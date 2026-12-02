import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { catchError, of } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { formatDate, formatDateTime } from '../../../shared/format/date-time';
import { formatUnit, formatVat } from '../../../shared/format/item-codes';
import { formatMoney } from '../../../shared/format/money';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { DetailRow, DetailsList, optionalRow } from '../../../shared/ui/details-list/details-list';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import {
  INVOICE_ACTION_LABELS,
  InvoiceAction,
  InvoicePermissions,
  PurchaseInvoice,
  PurchaseInvoiceLine,
  PurchaseInvoiceSummary,
  VatGroup,
  invoiceActions,
  invoiceTitle,
} from './purchase-invoice';
import { PurchaseInvoicesApi } from './purchase-invoices.api';

export interface PurchaseInvoiceDetailsData {
  readonly summary: PurchaseInvoiceSummary;
  readonly permissions: InvoicePermissions;
}

/** Closes with the action the user picked, or nothing. */
export type PurchaseInvoiceDetailsResult = InvoiceAction | undefined;

const QUANTITY_DECIMALS = 4;

@Component({
  selector: 'app-purchase-invoice-details-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    StatusBadge,
    DetailsList,
    DataList,
  ],
  template: `
    <h2 mat-dialog-title class="details-title">
      {{ heading }}
      <app-status-badge [status]="status()" />
    </h2>
    <mat-dialog-content>
      @if (view(); as current) {
        <app-details-list [rows]="current.header" />
        <h3 class="section-title">Lines</h3>
        <app-data-list [items]="current.lines" [columns]="current.lineColumns" />
        <h3 class="section-title">VAT breakdown</h3>
        <app-data-list [items]="current.vatGroups" [columns]="current.vatColumns" />
        <app-details-list class="totals" [rows]="current.totals" />
      } @else {
        <mat-progress-bar mode="indeterminate" />
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @for (action of actions(); track action) {
        <button mat-button [mat-dialog-close]="action">
          <mat-icon>{{ actionLabels[action].icon }}</mat-icon>
          {{ actionLabels[action].label }}
        </button>
      }
      <button mat-flat-button mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    .details-title {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .section-title {
      margin: 16px 0 8px;
      font: var(--mat-sys-title-small);
    }
    .totals {
      display: block;
      margin-top: 16px;
    }
  `,
})
export class PurchaseInvoiceDetailsDialog {
  private readonly data = inject<PurchaseInvoiceDetailsData>(MAT_DIALOG_DATA);
  private readonly actionRunner = inject(ActionRunner);

  protected readonly heading = invoiceTitle(this.data.summary);
  protected readonly actionLabels = INVOICE_ACTION_LABELS;
  protected readonly invoice = toSignal(
    inject(PurchaseInvoicesApi)
      .get(this.data.summary.id)
      .pipe(
        catchError((error: unknown) => {
          this.actionRunner.report(error);
          return of(null);
        }),
      ),
    { initialValue: null },
  );
  protected readonly status = computed(() => this.invoice()?.status ?? this.data.summary.status);
  protected readonly actions = computed(() => invoiceActions(this.status(), this.data.permissions));
  protected readonly view = computed(() => {
    const invoice = this.invoice();
    return invoice ? invoiceView(invoice) : null;
  });
}

function invoiceView(invoice: PurchaseInvoice) {
  const currency = invoice.currencyCode;
  return {
    header: headerRows(invoice),
    lines: invoice.lines ?? [],
    lineColumns: lineColumns(currency),
    vatGroups: (invoice.vatBreakdown ?? []) as readonly VatGroup[],
    vatColumns: vatColumns(currency),
    totals: totalRows(invoice),
  };
}

function headerRows(invoice: PurchaseInvoice): readonly DetailRow[] {
  const rows: (DetailRow | null)[] = [
    optionalRow('Supplier', invoice.supplierName),
    optionalRow('Contract', invoice.contractNumber),
    optionalRow('Supplier invoice number', invoice.supplierInvoiceNumber),
    optionalRow('Issue date', invoice.issueDate, formatDate),
    optionalRow('Due date', invoice.dueDate, formatDate),
    optionalRow('Posting date', invoice.postingDateTime, formatDateTime),
    optionalRow('Posted at', invoice.postedAt, formatDateTime),
    optionalRow('Currency', invoice.currencyCode),
    optionalRow('Buyer reference', invoice.buyerReference),
    optionalRow('Note', invoice.note),
  ];
  return rows.filter((row): row is DetailRow => row !== null);
}

function lineColumns(currency: string | undefined): readonly Column<PurchaseInvoiceLine>[] {
  return [
    {
      key: 'item',
      header: 'Item',
      value: (line) => [line.itemName, line.description].filter(Boolean).join(' — '),
      role: 'title',
    },
    {
      key: 'quantity',
      header: 'Quantity',
      value: (line) =>
        `${Number((line.quantity ?? 0).toFixed(QUANTITY_DECIMALS))} ${formatUnit(line.unitCode)}`,
      role: 'subtitle',
    },
    {
      key: 'price',
      header: 'Net unit price',
      value: (line) => formatMoney(line.unitPriceNet),
      align: 'end',
    },
    { key: 'vat', header: 'VAT', value: (line) => formatVat(line.vatCategory, line.vatRate) },
    {
      key: 'net',
      header: 'Net',
      value: (line) => formatMoney(line.lineNet, currency),
      align: 'end',
      role: 'trailing',
    },
  ];
}

function vatColumns(currency: string | undefined): readonly Column<VatGroup>[] {
  return [
    {
      key: 'category',
      header: 'Category',
      value: (group) => formatVat(group.category, group.rate),
      role: 'title',
    },
    {
      key: 'taxable',
      header: 'Taxable amount',
      value: (group) => formatMoney(group.taxableAmount, currency),
      align: 'end',
      role: 'subtitle',
    },
    {
      key: 'vat',
      header: 'VAT',
      value: (group) => formatMoney(group.vatAmount, currency),
      align: 'end',
      role: 'trailing',
    },
  ];
}

function totalRows(invoice: PurchaseInvoice): readonly DetailRow[] {
  const currency = invoice.currencyCode;
  return [
    { label: 'Net', value: formatMoney(invoice.totalNet, currency) },
    { label: 'VAT', value: formatMoney(invoice.totalVat, currency) },
    { label: 'Gross', value: formatMoney(invoice.totalGross, currency) },
  ];
}
