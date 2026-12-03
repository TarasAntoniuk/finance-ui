import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { catchError, of } from 'rxjs';
import { ActionRunner } from '../../core/errors/action-runner';
import { formatDate, formatDateTime } from '../../shared/format/date-time';
import { formatQuantity, formatUnit, formatVat } from '../../shared/format/item-codes';
import { formatMoney } from '../../shared/format/money';
import { Column } from '../../shared/ui/data-list/column';
import { DataList } from '../../shared/ui/data-list/data-list';
import { DetailRow, DetailsList, optionalRow } from '../../shared/ui/details-list/details-list';
import { StatusBadge } from '../../shared/ui/status-badge/status-badge';
import {
  INVOICE_ACTION_LABELS,
  Invoice,
  InvoiceAction,
  InvoiceKind,
  InvoiceLine,
  InvoicePermissions,
  InvoiceSummary,
  VatGroup,
  invoiceActions,
  invoiceTitle,
} from './invoice';
import { InvoicesApi } from './invoices.api';
import { TranslatePipe, translate } from '../../core/i18n/translate';

export interface InvoiceDetailsData {
  readonly kind: InvoiceKind;
  readonly summary: InvoiceSummary;
  readonly permissions: InvoicePermissions;
}

/** Closes with the action the user picked, or nothing. */
export type InvoiceDetailsResult = InvoiceAction | undefined;

@Component({
  selector: 'app-invoice-details-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    StatusBadge,
    DetailsList,
    DataList,
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title class="details-title">
      {{ heading }}
      <app-status-badge [status]="status()" />
    </h2>
    <mat-dialog-content>
      @if (view(); as current) {
        <app-details-list [rows]="current.header" />
        <h3 class="section-title">{{ 'invoices.lines' | translate }}</h3>
        <app-data-list [items]="current.lines" [columns]="current.lineColumns" />
        <h3 class="section-title">{{ 'invoices.vatBreakdown' | translate }}</h3>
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
      <button mat-flat-button mat-dialog-close>{{ 'action.close' | translate }}</button>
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
export class InvoiceDetailsDialog {
  private readonly data = inject<InvoiceDetailsData>(MAT_DIALOG_DATA);
  private readonly kind = this.data.kind;
  private readonly actionRunner = inject(ActionRunner);

  protected readonly heading = invoiceTitle(this.data.summary);
  protected readonly actionLabels = INVOICE_ACTION_LABELS;
  protected readonly invoice = toSignal(
    inject(InvoicesApi)
      .get(this.kind, this.data.summary.id)
      .pipe(
        catchError((error: unknown) => {
          this.actionRunner.report(error);
          return of(null);
        }),
      ),
    { initialValue: null },
  );
  protected readonly status = computed(() => this.invoice()?.status ?? this.data.summary.status);
  protected readonly actions = computed(() =>
    invoiceActions(this.kind, this.invoice() ?? this.data.summary, this.data.permissions),
  );
  protected readonly view = computed(() => {
    const invoice = this.invoice();
    return invoice ? invoiceView(this.kind, invoice) : null;
  });
}

function invoiceView(kind: InvoiceKind, invoice: Invoice) {
  const currency = invoice.currencyCode;
  return {
    header: headerRows(kind, invoice),
    lines: invoice.lines ?? [],
    lineColumns: lineColumns(currency, hasCostOfGoods(invoice)),
    vatGroups: (invoice.vatBreakdown ?? []) as readonly VatGroup[],
    vatColumns: vatColumns(currency),
    totals: totalRows(invoice),
  };
}

function headerRows(kind: InvoiceKind, invoice: Invoice): readonly DetailRow[] {
  const rows: (DetailRow | null)[] = [
    optionalRow(kind.counterpartyLabel, invoice.counterpartyName),
    optionalRow(translate('field.contract'), invoice.contractNumber),
    optionalRow(numberLabel(kind), invoice.number),
    optionalRow(translate('invoices.warehouse'), invoice.warehouseName),
    optionalRow(
      translate('invoices.reservation'),
      invoice.reserved ? translate('invoices.reservedInWarehouse') : undefined,
    ),
    optionalRow(translate('invoices.issueDate'), invoice.issueDate, formatDate),
    optionalRow(translate('invoices.dueDate'), invoice.dueDate, formatDate),
    optionalRow(translate('invoices.postingDate'), invoice.postingDateTime, formatDateTime),
    optionalRow(translate('invoices.postedAt'), invoice.postedAt, formatDateTime),
    optionalRow(translate('field.currency'), invoice.currencyCode),
    optionalRow(translate('invoices.buyerReference'), invoice.buyerReference),
    optionalRow(translate('invoices.note'), invoice.note),
  ];
  return rows.filter((row): row is DetailRow => row !== null);
}

function numberLabel(kind: InvoiceKind): string {
  return translate(kind.numberedOnPosting ? 'invoices.invoiceNumber' : 'invoices.supplierNumber');
}

function hasCostOfGoods(invoice: Invoice): boolean {
  return typeof invoice.costOfGoods === 'number';
}

/** Cost of goods is in the accounting currency, which may differ from the invoice's. */
const COST_OF_GOODS_COLUMN: Column<InvoiceLine> = {
  key: 'costOfGoods',
  header: translate('invoices.costOfGoods'),
  value: (line) => formatMoney(line.costOfGoods),
  align: 'end',
};

function lineColumns(
  currency: string | undefined,
  withCostOfGoods: boolean,
): readonly Column<InvoiceLine>[] {
  const columns: Column<InvoiceLine>[] = [
    {
      key: 'item',
      header: translate('invoices.item'),
      value: (line) => [line.itemName, line.description].filter(Boolean).join(' — '),
      role: 'title',
    },
    {
      key: 'quantity',
      header: translate('invoices.quantity'),
      value: (line) => `${formatQuantity(line.quantity ?? 0)} ${formatUnit(line.unitCode)}`,
      role: 'subtitle',
    },
    {
      key: 'price',
      header: translate('invoices.netUnitPrice'),
      value: (line) => formatMoney(line.unitPriceNet),
      align: 'end',
    },
    {
      key: 'vat',
      header: translate('invoices.vat'),
      value: (line) => formatVat(line.vatCategory, line.vatRate),
    },
    {
      key: 'net',
      header: translate('invoices.net'),
      value: (line) => formatMoney(line.lineNet, currency),
      align: 'end',
      role: 'trailing',
    },
  ];
  return withCostOfGoods ? [...columns, COST_OF_GOODS_COLUMN] : columns;
}

function vatColumns(currency: string | undefined): readonly Column<VatGroup>[] {
  return [
    {
      key: 'category',
      header: translate('invoices.category'),
      value: (group) => formatVat(group.category, group.rate),
      role: 'title',
    },
    {
      key: 'taxable',
      header: translate('invoices.taxable'),
      value: (group) => formatMoney(group.taxableAmount, currency),
      align: 'end',
      role: 'subtitle',
    },
    {
      key: 'vat',
      header: translate('invoices.vat'),
      value: (group) => formatMoney(group.vatAmount, currency),
      align: 'end',
      role: 'trailing',
    },
  ];
}

function totalRows(invoice: Invoice): readonly DetailRow[] {
  const currency = invoice.currencyCode;
  const totals: DetailRow[] = [
    { label: translate('invoices.net'), value: formatMoney(invoice.totalNet, currency) },
    { label: translate('invoices.vat'), value: formatMoney(invoice.totalVat, currency) },
    { label: translate('invoices.gross'), value: formatMoney(invoice.totalGross, currency) },
  ];
  return hasCostOfGoods(invoice)
    ? [
        ...totals,
        { label: translate('invoices.costOfGoods'), value: formatMoney(invoice.costOfGoods) },
      ]
    : totals;
}
