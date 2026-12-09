import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, of, switchMap } from 'rxjs';
import { DEFAULT_PAGE_SIZE, Page } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { TranslatePipe, translate } from '../../../core/i18n/translate';
import { Viewport } from '../../../core/layout/viewport';
import { formatDate } from '../../../shared/format/date-time';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { RowActions } from '../../../shared/ui/data-list/row-actions';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import {
  ALL_STATUSES,
  STATUS_FILTERS,
  StatusFilter,
  statusOrUndefined,
} from '../../../shared/ui/status-badge/status-filters';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { StockTransferSummary, TRANSFERS_ROUTE, TransfersApi } from './transfers.api';

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const EMPTY_PAGE: Page<StockTransferSummary> = {
  content: [],
  metadata: { currentPage: 0, totalPages: 0, pageSize: DEFAULT_PAGE_SIZE, totalElements: 0 },
};

export type TransferAction = 'edit' | 'post' | 'unpost' | 'delete';

const ACTION_LABELS: Readonly<Record<TransferAction, { label: string; icon: string }>> = {
  edit: { label: translate('action.edit'), icon: 'edit' },
  post: { label: translate('action.post'), icon: 'task_alt' },
  unpost: { label: translate('action.unpost'), icon: 'undo' },
  delete: { label: translate('action.delete'), icon: 'delete' },
};

/** What a user may do with a transfer: writers edit and post drafts and unpost; admins delete drafts. */
export function transferActions(
  transfer: Pick<StockTransferSummary, 'status'>,
  permissions: { readonly canWrite: boolean; readonly isAdmin: boolean },
): readonly TransferAction[] {
  if (!permissions.canWrite) {
    return [];
  }
  if (transfer.status === 'POSTED') {
    return ['unpost'];
  }
  if (transfer.status !== 'DRAFT') {
    return [];
  }
  return permissions.isAdmin ? ['edit', 'post', 'delete'] : ['edit', 'post'];
}

export const TRANSFER_COLUMNS: readonly Column<StockTransferSummary>[] = [
  {
    key: 'number',
    header: translate('transfers.number'),
    value: (transfer) => translate('transfers.numbered', { id: transfer.id }),
    role: 'title',
  },
  {
    key: 'route',
    header: translate('transfers.route'),
    value: (transfer) =>
      `${transfer.sourceWarehouseName ?? '—'} → ${transfer.targetWarehouseName ?? '—'}`,
    role: 'subtitle',
  },
  {
    key: 'date',
    header: translate('transfers.date'),
    value: (transfer) => formatDate(transfer.transferDate),
    nowrap: true,
  },
  {
    key: 'note',
    header: translate('transfers.note'),
    value: (transfer) => transfer.note ?? '',
  },
  {
    key: 'status',
    header: translate('field.status'),
    value: (transfer) => transfer.status ?? '',
    role: 'status',
  },
];

interface ListQuery {
  readonly page: number;
  readonly size: number;
  readonly status: StatusFilter;
  readonly warehouseId: number | null;
  readonly version: number;
}

/** Transfers between warehouses, newest first, filtered by warehouse and status. */
@Component({
  selector: 'app-transfers-page',
  imports: [
    DataList,
    RowActions,
    PageHeader,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
    MatSelectModule,
    TranslatePipe,
  ],
  template: `
    <app-page-header
      [title]="'transfers.title' | translate"
      [createLabel]="createLabel()"
      (create)="create()"
    />

    <div class="toolbar-row">
      <mat-form-field appearance="outline" class="warehouse-filter" subscriptSizing="dynamic">
        <mat-label>{{ 'transfers.warehouse' | translate }}</mat-label>
        <mat-select [value]="warehouseId()" (selectionChange)="filterByWarehouse($event.value)">
          <mat-option [value]="null">{{ 'status.ALL' | translate }}</mat-option>
          @for (warehouse of warehouses(); track warehouse.id) {
            <mat-option [value]="warehouse.id"
              >{{ warehouse.code }} · {{ warehouse.name }}</mat-option
            >
          }
        </mat-select>
      </mat-form-field>

      <mat-chip-listbox
        [attr.aria-label]="'action.filterByStatus' | translate"
        [value]="status()"
        (change)="filterByStatus($event.value)"
      >
        @for (filter of statusFilters; track filter.label) {
          <mat-chip-option [value]="filter.value" [selected]="status() === filter.value">
            {{ filter.label }}
          </mat-chip-option>
        }
      </mat-chip-listbox>
    </div>

    <app-data-list
      [items]="page().content"
      [columns]="columns"
      [loading]="loading()"
      [emptyMessage]="'transfers.empty' | translate"
      (rowSelected)="open($event)"
    >
      <ng-template appRowActions let-transfer>
        @if (actionsFor(transfer).length > 0) {
          <button
            mat-icon-button
            [attr.aria-label]="'action.rowActions' | translate"
            [matMenuTriggerFor]="menu"
            (click)="$event.stopPropagation()"
          >
            <mat-icon>more_vert</mat-icon>
          </button>
          <mat-menu #menu="matMenu" xPosition="before">
            @for (action of actionsFor(transfer); track action) {
              <button mat-menu-item (click)="perform(action, transfer)">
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
    .warehouse-filter {
      width: 100%;
      max-width: 280px;
    }
    mat-paginator {
      background: transparent;
    }
  `,
})
export class TransfersPage {
  private readonly api = inject(TransfersApi);
  private readonly confirmation = inject(Confirmation);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly isHandset = inject(Viewport).isHandset;
  protected readonly columns = TRANSFER_COLUMNS;
  protected readonly statusFilters = STATUS_FILTERS;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  protected readonly actionLabels = ACTION_LABELS;
  protected readonly createLabel = computed(() =>
    this.auth.canWrite() ? translate('transfers.create') : '',
  );
  protected readonly warehouses = toSignal(inject(ReferenceDataApi).warehouses(), {
    initialValue: [],
  });

  protected readonly status = signal<StatusFilter>(ALL_STATUSES);
  protected readonly warehouseId = signal<number | null>(null);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  protected readonly loading = signal(false);
  private readonly version = signal(0);

  private readonly query = computed<ListQuery>(() => ({
    page: this.pageIndex(),
    size: this.pageSize(),
    status: this.status(),
    warehouseId: this.warehouseId(),
    version: this.version(),
  }));
  protected readonly page = toSignal(
    toObservable(this.query).pipe(switchMap((query) => this.load(query))),
    { initialValue: EMPTY_PAGE },
  );

  protected actionsFor(transfer: StockTransferSummary): readonly TransferAction[] {
    return transferActions(transfer, {
      canWrite: this.auth.canWrite(),
      isAdmin: this.auth.isAdmin(),
    });
  }

  protected filterByStatus(status: StatusFilter | undefined): void {
    this.status.set(status ?? ALL_STATUSES);
    this.pageIndex.set(0);
  }

  protected filterByWarehouse(warehouseId: number | null): void {
    this.warehouseId.set(warehouseId);
    this.pageIndex.set(0);
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected create(): void {
    void this.router.navigate([TRANSFERS_ROUTE, 'new']);
  }

  protected open(transfer: StockTransferSummary): void {
    void this.router.navigate([TRANSFERS_ROUTE, transfer.id]);
  }

  protected async perform(action: TransferAction, transfer: StockTransferSummary): Promise<void> {
    switch (action) {
      case 'edit':
        this.open(transfer);
        return;
      case 'post':
        await this.run(this.api.post(transfer.id), translate('transfers.posted'));
        return;
      case 'unpost':
        await this.unpost(transfer);
        return;
      case 'delete':
        await this.remove(transfer);
        return;
    }
  }

  private async unpost(transfer: StockTransferSummary): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: translate('transfers.unpostTitle'),
      message: translate('transfers.unpostMessage'),
      confirmLabel: translate('action.unpost'),
    });
    if (confirmed) {
      await this.run(this.api.unpost(transfer.id), translate('transfers.returnedToDraft'));
    }
  }

  private async remove(transfer: StockTransferSummary): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: translate('transfers.deleteTitle'),
      message: translate('document.deleteDraftMessage'),
      confirmLabel: translate('action.delete'),
      destructive: true,
    });
    if (confirmed) {
      await this.run(this.api.delete(transfer.id), translate('transfers.deleted'));
    }
  }

  private async run(action: Observable<unknown>, successMessage: string): Promise<void> {
    if (await this.actions.run(action, successMessage)) {
      this.version.update((version) => version + 1);
    }
  }

  private load(query: ListQuery): Observable<Page<StockTransferSummary>> {
    this.loading.set(true);
    return this.api
      .list(
        { page: query.page, size: query.size },
        {
          status: statusOrUndefined(query.status),
          warehouseId: query.warehouseId ?? undefined,
        },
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
