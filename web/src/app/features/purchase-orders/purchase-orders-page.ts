import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, of, switchMap } from 'rxjs';
import { DEFAULT_PAGE_SIZE, Page } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { TranslatePipe, translate } from '../../core/i18n/translate';
import { Viewport } from '../../core/layout/viewport';
import { formatDate } from '../../shared/format/date-time';
import { formatMoney } from '../../shared/format/money';
import { Confirmation } from '../../shared/ui/confirm-dialog/confirmation';
import { Column } from '../../shared/ui/data-list/column';
import { DataList } from '../../shared/ui/data-list/data-list';
import { RowActions } from '../../shared/ui/data-list/row-actions';
import { PageHeader } from '../../shared/ui/page-header/page-header';
import { PURCHASE_INVOICES } from '../invoices/invoice-kinds';
import {
  PURCHASE_ORDERS_ROUTE,
  PurchaseOrderStatus,
  PurchaseOrderSummary,
  PurchaseOrdersApi,
} from './purchase-orders.api';

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const ALL = 'ALL';
const EMPTY_PAGE: Page<PurchaseOrderSummary> = {
  content: [],
  metadata: { currentPage: 0, totalPages: 0, pageSize: DEFAULT_PAGE_SIZE, totalElements: 0 },
};

type StatusChoice = PurchaseOrderStatus | typeof ALL;

const STATUS_CHOICES: readonly { label: string; value: StatusChoice }[] = [
  { label: translate('status.ALL'), value: ALL },
  { label: translate('status.DRAFT'), value: 'DRAFT' },
  { label: translate('status.CONFIRMED'), value: 'CONFIRMED' },
  { label: translate('status.RECEIVED'), value: 'RECEIVED' },
  { label: translate('status.CLOSED'), value: 'CLOSED' },
];

export type OrderAction = 'edit' | 'confirm' | 'receive' | 'close' | 'reopen' | 'delete';

const ACTION_LABELS: Readonly<Record<OrderAction, { label: string; icon: string }>> = {
  edit: { label: translate('action.edit'), icon: 'edit' },
  confirm: { label: translate('purchaseOrders.confirm'), icon: 'task_alt' },
  receive: { label: translate('purchaseOrders.receive'), icon: 'receipt_long' },
  close: { label: translate('purchaseOrders.close'), icon: 'block' },
  reopen: { label: translate('purchaseOrders.reopen'), icon: 'undo' },
  delete: { label: translate('action.delete'), icon: 'delete' },
};

/** What a user may do with an order: writers work drafts and confirmed orders; admins delete drafts. */
export function orderActions(
  order: Pick<PurchaseOrderSummary, 'status'>,
  permissions: { readonly canWrite: boolean; readonly isAdmin: boolean },
): readonly OrderAction[] {
  if (!permissions.canWrite) {
    return [];
  }
  switch (order.status) {
    case 'DRAFT':
      return permissions.isAdmin ? ['edit', 'confirm', 'delete'] : ['edit', 'confirm'];
    case 'CONFIRMED':
      return ['receive', 'close'];
    case 'CLOSED':
      return ['reopen'];
    default:
      return [];
  }
}

export const ORDER_COLUMNS: readonly Column<PurchaseOrderSummary>[] = [
  {
    key: 'number',
    header: translate('purchaseOrders.number'),
    value: (order) => translate('purchaseOrders.numbered', { id: order.id }),
    role: 'title',
  },
  {
    key: 'supplier',
    header: translate('purchaseOrders.supplier'),
    value: (order) => order.supplierName ?? '',
    role: 'subtitle',
  },
  {
    key: 'orderDate',
    header: translate('purchaseOrders.orderDate'),
    value: (order) => formatDate(order.orderDate),
    nowrap: true,
    desktop: true,
  },
  {
    key: 'deliveryDate',
    header: translate('purchaseOrders.deliveryDate'),
    value: (order) => formatDate(order.deliveryDate),
    nowrap: true,
  },
  {
    key: 'warehouse',
    header: translate('purchaseOrders.warehouse'),
    value: (order) => order.warehouseName ?? '',
    desktop: true,
  },
  {
    key: 'total',
    header: translate('invoices.gross'),
    value: (order) => formatMoney(order.totalGross, order.currencyCode),
    align: 'end',
    nowrap: true,
  },
  {
    key: 'status',
    header: translate('field.status'),
    value: (order) => order.status ?? '',
    role: 'status',
  },
];

interface ListQuery {
  readonly page: number;
  readonly size: number;
  readonly status: StatusChoice;
  readonly version: number;
}

/** Orders to suppliers, newest first, filtered by status. */
@Component({
  selector: 'app-purchase-orders-page',
  imports: [
    DataList,
    RowActions,
    PageHeader,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
    TranslatePipe,
  ],
  template: `
    <app-page-header
      [title]="'purchaseOrders.title' | translate"
      [createLabel]="createLabel()"
      (create)="create()"
    />

    <mat-chip-listbox
      class="toolbar-row"
      [attr.aria-label]="'action.filterByStatus' | translate"
      [value]="status()"
      (change)="filterByStatus($event.value)"
    >
      @for (choice of statusChoices; track choice.value) {
        <mat-chip-option [value]="choice.value" [selected]="status() === choice.value">
          {{ choice.label }}
        </mat-chip-option>
      }
    </mat-chip-listbox>

    <app-data-list
      [items]="page().content"
      [columns]="columns"
      [loading]="loading()"
      [emptyMessage]="'purchaseOrders.empty' | translate"
      (rowSelected)="open($event)"
    >
      <ng-template appRowActions let-order>
        @if (actionsFor(order).length > 0) {
          <button
            mat-icon-button
            [attr.aria-label]="'action.rowActions' | translate"
            [matMenuTriggerFor]="menu"
            (click)="$event.stopPropagation()"
          >
            <mat-icon>more_vert</mat-icon>
          </button>
          <mat-menu #menu="matMenu" xPosition="before">
            @for (action of actionsFor(order); track action) {
              <button mat-menu-item (click)="perform(action, order)">
                <mat-icon>{{ actionLabels[action].icon }}</mat-icon>
                <span>{{ actionLabels[action].label }}</span>
              </button>
            }
          </mat-menu>
        }
      </ng-template>
    </app-data-list>

    <mat-paginator
      [length]="page().metadata.totalElements"
      [pageIndex]="pageIndex()"
      [pageSize]="pageSize()"
      [pageSizeOptions]="pageSizeOptions"
      [hidePageSize]="isHandset()"
      (page)="changePage($event)"
    />
  `,
  styles: `
    mat-paginator {
      background: transparent;
    }
  `,
})
export class PurchaseOrdersPage {
  private readonly api = inject(PurchaseOrdersApi);
  private readonly confirmation = inject(Confirmation);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly isHandset = inject(Viewport).isHandset;
  protected readonly columns = ORDER_COLUMNS;
  protected readonly statusChoices = STATUS_CHOICES;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  protected readonly actionLabels = ACTION_LABELS;
  protected readonly createLabel = computed(() =>
    this.auth.canWrite() ? translate('purchaseOrders.create') : '',
  );

  protected readonly status = signal<StatusChoice>(ALL);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  protected readonly loading = signal(false);
  private readonly version = signal(0);

  private readonly query = computed<ListQuery>(() => ({
    page: this.pageIndex(),
    size: this.pageSize(),
    status: this.status(),
    version: this.version(),
  }));
  protected readonly page = toSignal(
    toObservable(this.query).pipe(switchMap((query) => this.load(query))),
    { initialValue: EMPTY_PAGE },
  );

  protected actionsFor(order: PurchaseOrderSummary): readonly OrderAction[] {
    return orderActions(order, { canWrite: this.auth.canWrite(), isAdmin: this.auth.isAdmin() });
  }

  protected filterByStatus(status: StatusChoice | undefined): void {
    this.status.set(status ?? ALL);
    this.pageIndex.set(0);
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected create(): void {
    void this.router.navigate([PURCHASE_ORDERS_ROUTE, 'new']);
  }

  protected open(order: PurchaseOrderSummary): void {
    void this.router.navigate([PURCHASE_ORDERS_ROUTE, order.id]);
  }

  protected async perform(action: OrderAction, order: PurchaseOrderSummary): Promise<void> {
    switch (action) {
      case 'edit':
        this.open(order);
        return;
      case 'confirm':
        await this.run(this.api.confirm(order.id), translate('purchaseOrders.confirmed'));
        return;
      case 'receive':
        void this.router.navigate([PURCHASE_INVOICES.route, 'new'], {
          queryParams: { fromOrder: order.id },
        });
        return;
      case 'close':
        await this.close(order);
        return;
      case 'reopen':
        await this.run(this.api.reopen(order.id), translate('purchaseOrders.reopened'));
        return;
      case 'delete':
        await this.remove(order);
        return;
    }
  }

  private async close(order: PurchaseOrderSummary): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: translate('purchaseOrders.closeTitle'),
      message: translate('purchaseOrders.closeMessage'),
      confirmLabel: translate('purchaseOrders.close'),
    });
    if (confirmed) {
      await this.run(this.api.close(order.id), translate('purchaseOrders.closed'));
    }
  }

  private async remove(order: PurchaseOrderSummary): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: translate('purchaseOrders.deleteTitle'),
      message: translate('document.deleteDraftMessage'),
      confirmLabel: translate('action.delete'),
      destructive: true,
    });
    if (confirmed) {
      await this.run(this.api.delete(order.id), translate('purchaseOrders.deleted'));
    }
  }

  private async run(action: Observable<unknown>, successMessage: string): Promise<void> {
    if (await this.actions.run(action, successMessage)) {
      this.version.update((version) => version + 1);
    }
  }

  private load(query: ListQuery): Observable<Page<PurchaseOrderSummary>> {
    this.loading.set(true);
    return this.api
      .list(
        { page: query.page, size: query.size },
        { status: query.status === ALL ? undefined : query.status },
      )
      .pipe(
        catchError((error: unknown) => {
          this.actions.report(error);
          return of(EMPTY_PAGE);
        }),
        finalize(() => this.loading.set(false)),
      );
  }
}
