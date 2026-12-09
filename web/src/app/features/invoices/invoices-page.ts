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
import { Observable, catchError, filter, finalize, firstValueFrom, map, of, switchMap } from 'rxjs';
import { DEFAULT_PAGE_SIZE, Page } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { formatDate } from '../../shared/format/date-time';
import { formatMoney } from '../../shared/format/money';
import { Confirmation } from '../../shared/ui/confirm-dialog/confirmation';
import { Column } from '../../shared/ui/data-list/column';
import { DataList } from '../../shared/ui/data-list/data-list';
import { RowActions } from '../../shared/ui/data-list/row-actions';
import { formDialogSize } from '../../shared/ui/dialog-size';
import { PageHeader } from '../../shared/ui/page-header/page-header';
import {
  ALL_STATUSES,
  STATUS_FILTERS,
  StatusFilter,
  statusOrUndefined,
} from '../../shared/ui/status-badge/status-filters';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import {
  INVOICE_ACTION_LABELS,
  INVOICE_KIND,
  InvoiceAction,
  InvoiceKind,
  InvoiceSummary,
  invoiceActions,
} from './invoice';
import {
  InvoiceDetailsData,
  InvoiceDetailsDialog,
  InvoiceDetailsResult,
} from './invoice-details-dialog';
import { InvoicesApi } from './invoices.api';
import { TranslatePipe, translate } from '../../core/i18n/translate';

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const EMPTY_PAGE: Page<InvoiceSummary> = {
  content: [],
  metadata: { currentPage: 0, totalPages: 0, pageSize: DEFAULT_PAGE_SIZE, totalElements: 0 },
};

/**
 * Administrators see every organization's invoices, so they get the organization first; without
 * it a sales draft of another organization looks like one of the organization a report is run for.
 */
export function invoiceColumns(
  kind: InvoiceKind,
  organizationNames: ReadonlyMap<number, string> | null = null,
): readonly Column<InvoiceSummary>[] {
  return [
    ...(organizationNames ? [organizationColumn(organizationNames)] : []),
    ...baseColumns(kind),
    ...(kind.reservesStock ? [RESERVATION_COLUMN] : []),
  ];
}

function organizationColumn(names: ReadonlyMap<number, string>): Column<InvoiceSummary> {
  return {
    key: 'organization',
    header: translate('field.organization'),
    value: (invoice) =>
      (invoice.organizationId !== undefined ? names.get(invoice.organizationId) : undefined) ?? '—',
  };
}

/** Only reserving drafts say so; other rows stay blank. */
const RESERVATION_COLUMN: Column<InvoiceSummary> = {
  key: 'reservation',
  header: translate('invoices.reservation'),
  value: (invoice) => (invoice.reserved ? translate('invoices.goodsReserved') : ''),
  nowrap: true,
};

function baseColumns(kind: InvoiceKind): Column<InvoiceSummary>[] {
  return [
    {
      key: 'number',
      header: translate('invoices.number'),
      value: (invoice) =>
        invoice.number ?? (kind.numberedOnPosting ? translate('invoices.notNumbered') : '—'),
      role: 'title',
    },
    {
      key: 'counterparty',
      header: kind.counterpartyLabel,
      value: (invoice) => invoice.counterpartyName ?? '—',
      role: 'subtitle',
    },
    {
      key: 'contract',
      header: translate('field.contract'),
      value: (invoice) => invoice.contractNumber ?? '—',
    },
    {
      key: 'issued',
      header: translate('invoices.issueDate'),
      value: (invoice) => formatDate(invoice.issueDate),
    },
    {
      key: 'due',
      header: translate('invoices.dueDate'),
      value: (invoice) => formatDate(invoice.dueDate),
    },
    {
      key: 'gross',
      header: translate('invoices.grossTotal'),
      value: (invoice) => formatMoney(invoice.totalGross, invoice.currencyCode),
      align: 'end',
      nowrap: true,
      role: 'trailing',
    },
    {
      key: 'status',
      header: translate('field.status'),
      value: (invoice) => invoice.status,
      role: 'status',
    },
  ];
}

interface ListQuery {
  readonly page: number;
  readonly size: number;
  readonly status: StatusFilter;
  readonly counterpartyId: number | null;
  readonly version: number;
}

@Component({
  selector: 'app-invoices-page',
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
  templateUrl: './invoices-page.html',
  styles: `
    .counterparty-filter {
      width: 100%;
      max-width: 280px;
    }
    mat-paginator {
      background: transparent;
    }
  `,
})
/** List of one invoice kind, chosen by the route through INVOICE_KIND. */
export class InvoicesPage {
  private readonly api = inject(InvoicesApi);
  private readonly dialog = inject(MatDialog);
  private readonly confirmation = inject(Confirmation);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly referenceData = inject(ReferenceDataApi);

  protected readonly kind = inject(INVOICE_KIND);
  protected readonly isHandset = inject(Viewport).isHandset;
  private readonly organizationNames = toSignal(
    toObservable(this.auth.isAdmin).pipe(
      filter(Boolean),
      switchMap(() => this.referenceData.organizations()),
      map(
        (organizations) =>
          new Map(organizations.map((organization) => [organization.id, organization.name ?? ''])),
      ),
    ),
    { initialValue: new Map<number, string>() },
  );
  protected readonly columns = computed(() =>
    invoiceColumns(this.kind, this.auth.isAdmin() ? this.organizationNames() : null),
  );
  protected readonly statusFilters = STATUS_FILTERS;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  protected readonly actionLabels = INVOICE_ACTION_LABELS;
  protected readonly createLabel = computed(() =>
    this.auth.canWrite() ? translate('invoices.create') : '',
  );
  private readonly allCounterparties = toSignal(this.referenceData.counterparties(), {
    initialValue: [],
  });
  protected readonly counterparties = computed(() =>
    this.allCounterparties().filter(
      (counterparty) => counterparty.type !== this.kind.excludedCounterpartyType,
    ),
  );

  protected readonly status = signal<StatusFilter>(ALL_STATUSES);
  protected readonly counterpartyId = signal<number | null>(null);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  protected readonly loading = signal(false);
  private readonly version = signal(0);

  private readonly query = computed<ListQuery>(() => ({
    page: this.pageIndex(),
    size: this.pageSize(),
    status: this.status(),
    counterpartyId: this.counterpartyId(),
    version: this.version(),
  }));
  protected readonly page = toSignal(
    toObservable(this.query).pipe(switchMap((query) => this.load(query))),
    { initialValue: EMPTY_PAGE },
  );

  protected actionsFor(invoice: InvoiceSummary): readonly InvoiceAction[] {
    return invoiceActions(this.kind, invoice, this.permissions());
  }

  protected filterByStatus(status: StatusFilter | undefined): void {
    this.status.set(status ?? ALL_STATUSES);
    this.pageIndex.set(0);
  }

  protected filterByCounterparty(counterpartyId: number | null): void {
    this.counterpartyId.set(counterpartyId);
    this.pageIndex.set(0);
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected create(): void {
    void this.router.navigate([this.kind.route, 'new']);
  }

  protected async view(invoice: InvoiceSummary): Promise<void> {
    const reference = this.dialog.open<
      InvoiceDetailsDialog,
      InvoiceDetailsData,
      InvoiceDetailsResult
    >(InvoiceDetailsDialog, {
      data: { kind: this.kind, summary: invoice, permissions: this.permissions() },
      ...formDialogSize(this.isHandset()),
    });
    const action = await firstValueFrom(reference.afterClosed());
    if (action) {
      await this.perform(action, invoice);
    }
  }

  protected async perform(action: InvoiceAction, invoice: InvoiceSummary): Promise<void> {
    switch (action) {
      case 'edit':
        await this.router.navigate([this.kind.route, invoice.id]);
        return;
      case 'post':
        await this.run(this.api.post(this.kind, invoice.id), translate('invoices.posted'));
        return;
      case 'unpost':
        await this.unpost(invoice);
        return;
      case 'reserve':
        await this.run(
          this.api.reserve(this.kind, invoice.id),
          translate('invoices.goodsReserved'),
        );
        return;
      case 'release':
        await this.run(
          this.api.release(this.kind, invoice.id),
          translate('invoices.reservationReleased'),
        );
        return;
      case 'delete':
        await this.remove(invoice);
        return;
    }
  }

  private async unpost(invoice: InvoiceSummary): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: translate('invoices.unpostTitle'),
      message: this.kind.unpostMessage,
      confirmLabel: translate('action.unpost'),
    });
    if (confirmed) {
      await this.run(this.api.unpost(this.kind, invoice.id), translate('invoices.returnedToDraft'));
    }
  }

  private async remove(invoice: InvoiceSummary): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: translate('invoices.deleteTitle'),
      message: translate('document.deleteDraftMessage'),
      confirmLabel: translate('action.delete'),
      destructive: true,
    });
    if (confirmed) {
      await this.run(this.api.delete(this.kind, invoice.id), translate('invoices.deleted'));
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

  private load(query: ListQuery): Observable<Page<InvoiceSummary>> {
    this.loading.set(true);
    return this.api
      .list(
        this.kind,
        { page: query.page, size: query.size },
        {
          status: statusOrUndefined(query.status),
          counterpartyId: query.counterpartyId ?? undefined,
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
