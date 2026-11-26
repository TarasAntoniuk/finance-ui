import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Observable, catchError, finalize, firstValueFrom, of, switchMap } from 'rxjs';
import { DEFAULT_PAGE_SIZE, DocumentStatus, Page } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { errorMessage } from '../../../core/errors/error-message';
import { Notifier } from '../../../core/errors/notifier';
import { Viewport } from '../../../core/layout/viewport';
import { formatDateTime } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { RowActions } from '../../../shared/ui/data-list/row-actions';
import { formDialogSize } from '../../../shared/ui/dialog-size';
import { BankPayment, paymentTypeLabel } from './bank-payment';
import { BankPaymentDetailsDialog } from './bank-payment-details-dialog';
import { BankPaymentFormData, BankPaymentFormDialog } from './bank-payment-form-dialog';
import { BankPaymentsApi } from './bank-payments.api';

const EMPTY_PAGE: Page<BankPayment> = {
  content: [],
  metadata: { currentPage: 0, totalPages: 0, pageSize: DEFAULT_PAGE_SIZE, totalElements: 0 },
};
const PAGE_SIZE_OPTIONS = [10, 20, 50];

const ALL_STATUSES = 'ALL';
type StatusFilter = DocumentStatus | typeof ALL_STATUSES;

export const STATUS_FILTERS: readonly { label: string; value: StatusFilter }[] = [
  { label: 'All', value: ALL_STATUSES },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Posted', value: 'POSTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

export const PAYMENT_COLUMNS: readonly Column<BankPayment>[] = [
  {
    key: 'date',
    header: 'Date',
    value: (payment) => formatDateTime(payment.transactionDateTime),
    role: 'subtitle',
  },
  { key: 'type', header: 'Type', value: (payment) => paymentTypeLabel(payment.paymentType) },
  {
    key: 'counterparty',
    header: 'Counterparty',
    value: (payment) => payment.counterparty?.name ?? '—',
    role: 'title',
  },
  { key: 'account', header: 'Account', value: (payment) => payment.account?.accountNumber ?? '—' },
  {
    key: 'amount',
    header: 'Amount',
    value: (payment) => formatMoney(payment.amount, payment.currency?.code),
    align: 'end',
    role: 'trailing',
  },
  { key: 'status', header: 'Status', value: (payment) => payment.status, role: 'status' },
];

interface ListQuery {
  readonly page: number;
  readonly size: number;
  readonly status: StatusFilter;
  readonly version: number;
}

@Component({
  selector: 'app-bank-payments-page',
  imports: [
    DataList,
    RowActions,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
  ],
  templateUrl: './bank-payments-page.html',
  styleUrl: './bank-payments-page.scss',
})
export class BankPaymentsPage {
  private readonly api = inject(BankPaymentsApi);
  private readonly dialog = inject(MatDialog);
  private readonly confirmation = inject(Confirmation);
  private readonly notifier = inject(Notifier);
  private readonly auth = inject(AuthService);

  protected readonly isHandset = inject(Viewport).isHandset;
  protected readonly canWrite = this.auth.canWrite;
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly columns = PAYMENT_COLUMNS;
  protected readonly statusFilters = STATUS_FILTERS;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;

  protected readonly status = signal<StatusFilter>(ALL_STATUSES);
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
  protected readonly payments = computed(() => this.page().content);

  protected filterBy(status: StatusFilter | undefined): void {
    this.status.set(status ?? ALL_STATUSES);
    this.pageIndex.set(0);
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected view(payment: BankPayment): void {
    this.dialog.open(BankPaymentDetailsDialog, {
      data: payment,
      ...formDialogSize(this.isHandset()),
    });
  }

  protected async create(): Promise<void> {
    await this.openForm({});
  }

  protected async edit(payment: BankPayment): Promise<void> {
    await this.openForm({ payment });
  }

  protected async post(payment: BankPayment): Promise<void> {
    await this.run(this.api.post(payment.id), 'Payment posted');
  }

  protected async unpost(payment: BankPayment): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: 'Unpost payment?',
      message: 'A reversal entry is recorded and the payment returns to draft.',
      confirmLabel: 'Unpost',
    });
    if (confirmed) {
      await this.run(this.api.unpost(payment.id), 'Payment returned to draft');
    }
  }

  protected async remove(payment: BankPayment): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: 'Delete payment?',
      message: 'The draft is removed permanently.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (confirmed) {
      await this.run(this.api.delete(payment.id), 'Payment deleted');
    }
  }

  private async openForm(data: BankPaymentFormData): Promise<void> {
    const reference = this.dialog.open<BankPaymentFormDialog, BankPaymentFormData, BankPayment>(
      BankPaymentFormDialog,
      { data, ...formDialogSize(this.isHandset()) },
    );
    const saved = await firstValueFrom(reference.afterClosed());
    if (saved) {
      this.notifier.success(data.payment ? 'Payment saved' : 'Payment created');
      this.reload();
    }
  }

  private async run(action: Observable<unknown>, successMessage: string): Promise<void> {
    try {
      await firstValueFrom(action, { defaultValue: null });
      this.notifier.success(successMessage);
      this.reload();
    } catch (error) {
      const message = errorMessage(error);
      if (message) {
        this.notifier.error(message);
      }
    }
  }

  private reload(): void {
    this.version.update((version) => version + 1);
  }

  private load(query: ListQuery): Observable<Page<BankPayment>> {
    this.loading.set(true);
    return this.api
      .list(
        { page: query.page, size: query.size },
        query.status === ALL_STATUSES ? undefined : query.status,
      )
      .pipe(
        catchError((error: unknown) => {
          const message = errorMessage(error);
          if (message) {
            this.notifier.error(message);
          }
          return of(EMPTY_PAGE);
        }),
        finalize(() => this.loading.set(false)),
      );
  }
}
