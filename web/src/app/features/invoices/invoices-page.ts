import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, firstValueFrom, of, switchMap } from 'rxjs';
import { DEFAULT_PAGE_SIZE, Page } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { formatDate } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { RowActions } from '../../../shared/ui/data-list/row-actions';
import { formDialogSize } from '../../../shared/ui/dialog-size';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import {
  ALL_STATUSES,
  STATUS_FILTERS,
  StatusFilter,
  statusOrUndefined,
} from '../../../shared/ui/status-badge/status-filters';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import {
  INVOICE_ACTION_LABELS,
  InvoiceAction,
  PURCHASE_INVOICES_ROUTE,
  PurchaseInvoiceSummary,
  invoiceActions,
} from './purchase-invoice';
import {
  PurchaseInvoiceDetailsData,
  PurchaseInvoiceDetailsDialog,
  PurchaseInvoiceDetailsResult,
} from './purchase-invoice-details-dialog';
import { PurchaseInvoicesApi } from './purchase-invoices.api';

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const EMPTY_PAGE: Page<PurchaseInvoiceSummary> = {
  content: [],
  metadata: { currentPage: 0, totalPages: 0, pageSize: DEFAULT_PAGE_SIZE, totalElements: 0 },
};

export const INVOICE_COLUMNS: readonly Column<PurchaseInvoiceSummary>[] = [
  {
    key: 'number',
    header: 'Number',
    value: (invoice) => invoice.supplierInvoiceNumber ?? '—',
    role: 'title',
  },
  {
    key: 'supplier',
    header: 'Supplier',
    value: (invoice) => invoice.supplierName ?? '—',
    role: 'subtitle',
  },
  { key: 'issued', header: 'Issue date', value: (invoice) => formatDate(invoice.issueDate) },
  { key: 'due', header: 'Due date', value: (invoice) => formatDate(invoice.dueDate) },
  {
    key: 'gross',
    header: 'Gross total',
    value: (invoice) => formatMoney(invoice.totalGross, invoice.currencyCode),
    align: 'end',
    nowrap: true,
    role: 'trailing',
  },
  { key: 'status', header: 'Status', value: (invoice) => invoice.status, role: 'status' },
];

interface ListQuery {
  readonly page: number;
  readonly size: number;
  readonly status: StatusFilter;
  readonly supplierId: number | null;
  readonly version: number;
}

@Component({
  selector: 'app-purchase-invoices-page',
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
  ],
  templateUrl: './purchase-invoices-page.html',
  styles: `
    .supplier-filter {
      width: 100%;
      max-width: 280px;
    }
    mat-paginator {
      background: transparent;
    }
  `,
})
export class PurchaseInvoicesPage {
  private readonly api = inject(PurchaseInvoicesApi);
  private readonly dialog = inject(MatDialog);
  private readonly confirmation = inject(Confirmation);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly isHandset = inject(Viewport).isHandset;
  protected readonly columns = INVOICE_COLUMNS;
  protected readonly statusFilters = STATUS_FILTERS;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  protected readonly actionLabels = INVOICE_ACTION_LABELS;
  protected readonly createLabel = computed(() => (this.auth.canWrite() ? 'New invoice' : ''));
  protected readonly suppliers = toSignal(inject(ReferenceDataApi).counterparties(), {
    initialValue: [],
  });

  protected readonly status = signal<StatusFilter>(ALL_STATUSES);
  protected readonly supplierId = signal<number | null>(null);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  protected readonly loading = signal(false);
  private readonly version = signal(0);

  private readonly query = computed<ListQuery>(() => ({
    page: this.pageIndex(),
    size: this.pageSize(),
    status: this.status(),
    supplierId: this.supplierId(),
    version: this.version(),
  }));
  protected readonly page = toSignal(
    toObservable(this.query).pipe(switchMap((query) => this.load(query))),
    { initialValue: EMPTY_PAGE },
  );

  protected actionsFor(invoice: PurchaseInvoiceSummary): readonly InvoiceAction[] {
    return invoiceActions(invoice.status, this.permissions());
  }

  protected filterByStatus(status: StatusFilter | undefined): void {
    this.status.set(status ?? ALL_STATUSES);
    this.pageIndex.set(0);
  }

  protected filterBySupplier(supplierId: number | null): void {
    this.supplierId.set(supplierId);
    this.pageIndex.set(0);
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected create(): void {
    void this.router.navigate([PURCHASE_INVOICES_ROUTE, 'new']);
  }

  protected async view(invoice: PurchaseInvoiceSummary): Promise<void> {
    const reference = this.dialog.open<
      PurchaseInvoiceDetailsDialog,
      PurchaseInvoiceDetailsData,
      PurchaseInvoiceDetailsResult
    >(PurchaseInvoiceDetailsDialog, {
      data: { summary: invoice, permissions: this.permissions() },
      ...formDialogSize(this.isHandset()),
    });
    const action = await firstValueFrom(reference.afterClosed());
    if (action) {
      await this.perform(action, invoice);
    }
  }

  protected async perform(action: InvoiceAction, invoice: PurchaseInvoiceSummary): Promise<void> {
    switch (action) {
      case 'edit':
        await this.router.navigate([PURCHASE_INVOICES_ROUTE, invoice.id]);
        return;
      case 'post':
        await this.run(this.api.post(invoice.id), 'Invoice posted');
        return;
      case 'unpost':
        await this.unpost(invoice);
        return;
      case 'delete':
        await this.remove(invoice);
        return;
    }
  }

  private async unpost(invoice: PurchaseInvoiceSummary): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: 'Unpost invoice?',
      message:
        'The debt to the supplier is reversed and the invoice returns to draft. Payments allocated to it must be unposted first.',
      confirmLabel: 'Unpost',
    });
    if (confirmed) {
      await this.run(this.api.unpost(invoice.id), 'Invoice returned to draft');
    }
  }

  private async remove(invoice: PurchaseInvoiceSummary): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: 'Delete invoice?',
      message: 'The draft is removed permanently.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (confirmed) {
      await this.run(this.api.delete(invoice.id), 'Invoice deleted');
    }
  }

  private permissions() {
    return { canWrite: this.auth.canWrite(), isAdmin: this.auth.isAdmin() };
  }

  private async run(action: Observable<unknown>, successMessage: string): Promise<void> {
    if (await this.actions.run(action, successMessage)) {
      this.version.update((version) => version + 1);
    }
  }

  private load(query: ListQuery): Observable<Page<PurchaseInvoiceSummary>> {
    this.loading.set(true);
    return this.api
      .list(
        { page: query.page, size: query.size },
        { status: statusOrUndefined(query.status), supplierId: query.supplierId ?? undefined },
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
