import { Component, inject, input, numberAttribute, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, finalize, firstValueFrom, of, switchMap } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { formatDate } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { formDialogSize } from '../../../shared/ui/dialog-size';
import {
  BankDocumentDetailsData,
  BankDocumentDetailsDialog,
} from '../../banking/bank-documents/bank-document-details-dialog';
import { PAYMENTS } from '../../banking/bank-documents/bank-document-kinds';
import { BankDocumentsApi } from '../../banking/bank-documents/bank-documents.api';
import { PURCHASE_INVOICES_ROUTE } from '../purchase-invoices/purchase-invoice';
import {
  INVOICE_DOCUMENT,
  OpenItem,
  PAYABLES_ROUTE,
  PAYMENT_DOCUMENT,
  documentLabel,
  openItemState,
} from './settlement';
import { SettlementsApi } from './settlements.api';

export const OPEN_ITEM_COLUMNS: readonly Column<OpenItem>[] = [
  { key: 'document', header: 'Document', value: documentLabel, role: 'title' },
  {
    key: 'date',
    header: 'Document date',
    value: (item) => formatDate(item.documentDate),
    role: 'subtitle',
  },
  { key: 'due', header: 'Due date', value: (item) => formatDate(item.dueDate) },
  { key: 'contract', header: 'Contract', value: (item) => item.contractNumber ?? '—' },
  {
    key: 'amount',
    header: 'Open amount',
    value: (item) => formatMoney(Math.abs(item.openAmount), item.currencyCode),
    align: 'end',
    nowrap: true,
    role: 'trailing',
  },
  { key: 'state', header: 'State', value: openItemState, role: 'status' },
];

/** Unpaid invoices and unused prepayments of one counterparty, oldest due date first. */
@Component({
  selector: 'app-open-items-page',
  imports: [DataList, MatButtonModule, MatIconModule, RouterLink],
  template: `
    <header class="details-header">
      <a
        mat-icon-button
        [routerLink]="backRoute"
        [queryParams]="backQuery()"
        aria-label="Back to payables"
      >
        <mat-icon>arrow_back</mat-icon>
      </a>
      <div>
        <h1>{{ name() || 'Counterparty' }}</h1>
        <p>Open invoices and prepayments</p>
      </div>
    </header>

    <app-data-list
      [items]="items()"
      [columns]="columns"
      [loading]="loading()"
      emptyMessage="Nothing open with this counterparty."
      (rowSelected)="openDocument($event)"
    />
  `,
  styles: `
    .details-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;
    }
    .details-header h1 {
      margin: 0;
      font: var(--mat-sys-title-large);
      overflow-wrap: anywhere;
    }
    .details-header p {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class OpenItemsPage {
  private readonly api = inject(SettlementsApi);
  private readonly payments = inject(BankDocumentsApi);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly isHandset = inject(Viewport).isHandset;

  /** Route parameter and query parameters, bound by the router. */
  readonly counterpartyId = input.required({ transform: numberAttribute });
  readonly name = input<string>();
  readonly organization = input(null, {
    transform: (value: unknown) =>
      value === undefined || value === null ? null : numberAttribute(value),
  });

  protected readonly backRoute = PAYABLES_ROUTE;
  protected readonly columns = OPEN_ITEM_COLUMNS;
  protected readonly loading = signal(false);

  protected readonly items = toSignal(
    combineLatest([toObservable(this.counterpartyId), toObservable(this.organization)]).pipe(
      switchMap(([counterpartyId, organizationId]) => {
        this.loading.set(true);
        return this.api.openItems(counterpartyId, organizationId).pipe(
          catchError((error: unknown) => {
            this.actions.report(error);
            return of([] as readonly OpenItem[]);
          }),
          finalize(() => this.loading.set(false)),
        );
      }),
    ),
    { initialValue: [] as readonly OpenItem[] },
  );

  protected backQuery(): Record<string, number> {
    const organization = this.organization();
    return organization === null ? {} : { organization };
  }

  protected async openDocument(item: OpenItem): Promise<void> {
    if (item.documentType === INVOICE_DOCUMENT) {
      await this.router.navigate([PURCHASE_INVOICES_ROUTE, item.documentId]);
      return;
    }
    if (item.documentType === PAYMENT_DOCUMENT) {
      await this.showPayment(item.documentId);
    }
  }

  private async showPayment(id: number): Promise<void> {
    try {
      const document = await firstValueFrom(this.payments.get(PAYMENTS, id));
      this.dialog.open<BankDocumentDetailsDialog, BankDocumentDetailsData>(
        BankDocumentDetailsDialog,
        { data: { kind: PAYMENTS, document }, ...formDialogSize(this.isHandset()) },
      );
    } catch (error) {
      this.actions.report(error);
    }
  }
}
