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
import { ActionRunner } from '../../../core/errors/action-runner';
import { Notifier } from '../../../core/errors/notifier';
import { Viewport } from '../../../core/layout/viewport';
import { formatDateTime } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { capitalize } from '../../../shared/format/text';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { RowActions } from '../../../shared/ui/data-list/row-actions';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { formDialogSize } from '../../../shared/ui/dialog-size';
import { BANK_DOCUMENT_KIND, BankDocument, BankDocumentKind, typeLabel } from './bank-document';
import { BankDocumentDetailsData, BankDocumentDetailsDialog } from './bank-document-details-dialog';
import { BankDocumentFormData, BankDocumentFormDialog } from './bank-document-form-dialog';
import { BankDocumentsApi } from './bank-documents.api';

const EMPTY_PAGE: Page<BankDocument> = {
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

export function documentColumns(kind: BankDocumentKind): readonly Column<BankDocument>[] {
  return [
    {
      key: 'date',
      header: 'Date',
      value: (document) => formatDateTime(document.transactionDateTime),
      role: 'subtitle',
    },
    { key: 'type', header: 'Type', value: (document) => typeLabel(kind, document.type) },
    {
      key: 'counterparty',
      header: 'Counterparty',
      value: (document) => document.counterparty?.name ?? '—',
      role: 'title',
    },
    {
      key: 'account',
      header: 'Account',
      value: (document) => document.account?.accountNumber ?? '—',
    },
    {
      key: 'amount',
      header: 'Amount',
      value: (document) => formatMoney(document.amount, document.currency?.code),
      align: 'end',
      role: 'trailing',
    },
    { key: 'status', header: 'Status', value: (document) => document.status, role: 'status' },
  ];
}

interface ListQuery {
  readonly page: number;
  readonly size: number;
  readonly status: StatusFilter;
  readonly version: number;
}

/** List page for one kind of bank document, chosen by the route through BANK_DOCUMENT_KIND. */
@Component({
  selector: 'app-bank-documents-page',
  imports: [
    DataList,
    RowActions,
    PageHeader,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
  ],
  templateUrl: './bank-documents-page.html',
  styleUrl: './bank-documents-page.scss',
})
export class BankDocumentsPage {
  private readonly api = inject(BankDocumentsApi);
  private readonly dialog = inject(MatDialog);
  private readonly confirmation = inject(Confirmation);
  private readonly notifier = inject(Notifier);
  private readonly actions = inject(ActionRunner);
  private readonly auth = inject(AuthService);

  protected readonly kind = inject(BANK_DOCUMENT_KIND);
  protected readonly isHandset = inject(Viewport).isHandset;
  protected readonly canWrite = this.auth.canWrite;
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly columns = documentColumns(this.kind);
  protected readonly statusFilters = STATUS_FILTERS;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  protected readonly createLabel = computed(() => (this.canWrite() ? `New ${this.kind.noun}` : ''));
  private readonly nounTitle = capitalize(this.kind.noun);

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
  protected readonly documents = computed(() => this.page().content);

  protected filterBy(status: StatusFilter | undefined): void {
    this.status.set(status ?? ALL_STATUSES);
    this.pageIndex.set(0);
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected view(document: BankDocument): void {
    this.dialog.open<BankDocumentDetailsDialog, BankDocumentDetailsData>(
      BankDocumentDetailsDialog,
      {
        data: { kind: this.kind, document },
        ...formDialogSize(this.isHandset()),
      },
    );
  }

  protected async create(): Promise<void> {
    await this.openForm({ kind: this.kind });
  }

  protected async edit(document: BankDocument): Promise<void> {
    await this.openForm({ kind: this.kind, document });
  }

  protected async post(document: BankDocument): Promise<void> {
    await this.run(this.api.post(this.kind, document.id), `${this.nounTitle} posted`);
  }

  protected async unpost(document: BankDocument): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: `Unpost ${this.kind.noun}?`,
      message: `A reversal entry is recorded and the ${this.kind.noun} returns to draft.`,
      confirmLabel: 'Unpost',
    });
    if (confirmed) {
      await this.run(
        this.api.unpost(this.kind, document.id),
        `${this.nounTitle} returned to draft`,
      );
    }
  }

  protected async remove(document: BankDocument): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: `Delete ${this.kind.noun}?`,
      message: 'The draft is removed permanently.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (confirmed) {
      await this.run(this.api.delete(this.kind, document.id), `${this.nounTitle} deleted`);
    }
  }

  private async openForm(data: BankDocumentFormData): Promise<void> {
    const reference = this.dialog.open<BankDocumentFormDialog, BankDocumentFormData, BankDocument>(
      BankDocumentFormDialog,
      { data, ...formDialogSize(this.isHandset()) },
    );
    const saved = await firstValueFrom(reference.afterClosed());
    if (saved) {
      this.notifier.success(`${this.nounTitle} ${data.document ? 'saved' : 'created'}`);
      this.reload();
    }
  }

  private async run(action: Observable<unknown>, successMessage: string): Promise<void> {
    if (await this.actions.run(action, successMessage)) {
      this.reload();
    }
  }

  private reload(): void {
    this.version.update((version) => version + 1);
  }

  private load(query: ListQuery): Observable<Page<BankDocument>> {
    this.loading.set(true);
    const status = query.status === ALL_STATUSES ? undefined : query.status;
    return this.api.list(this.kind, { page: query.page, size: query.size }, status).pipe(
      catchError((error: unknown) => {
        this.actions.report(error);
        return of(EMPTY_PAGE);
      }),
      finalize(() => this.loading.set(false)),
    );
  }
}
