import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, combineLatest, finalize, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { TranslatePipe, TranslationKey, translate } from '../../core/i18n/translate';
import { formatDateTime } from '../../shared/format/date-time';
import { formatQuantity } from '../../shared/format/item-codes';
import { formatMoney } from '../../shared/format/money';
import { Column } from '../../shared/ui/data-list/column';
import { DataList } from '../../shared/ui/data-list/data-list';
import { PageHeader } from '../../shared/ui/page-header/page-header';
import { StatTile } from '../../shared/ui/stat-tile/stat-tile';
import { PURCHASE_INVOICES, SALES_INVOICES } from '../invoices/invoice-kinds';
import { Period, PeriodType, periodContaining } from '../reports/period';
import { PeriodPicker } from '../reports/period-picker';
import { PURCHASE_INVOICE_DOCUMENT, SALES_INVOICE_DOCUMENT } from '../settlements/settlement';
import { CsvExportButton } from './csv-export-button';
import { dimensionColumns, unitCostColumn } from './stock-columns';
import { StockFilters } from './stock-filters';
import { canAsk, initialStockQuery } from './stock-query';
import { TRANSFERS_ROUTE } from './transfers/transfers.api';
import { StockApi, StockMovementLine, StockMovementReport, StockQuery } from './stock.api';

const EMPTY_REPORT: StockMovementReport = { lines: [] };
const DEFAULT_TYPE = 'MONTH';
const EVERY_DIMENSION = ['WAREHOUSE', 'ITEM', 'LOT'] as const;

/** Movement document types the backend writes (`StockTransfer.DOCUMENT_TYPE`). */
const TRANSFER_DOCUMENT = 'StockTransfer';

const DOCUMENT_ROUTES: Readonly<Record<string, string>> = {
  [PURCHASE_INVOICE_DOCUMENT]: PURCHASE_INVOICES.route,
  [SALES_INVOICE_DOCUMENT]: SALES_INVOICES.route,
  [TRANSFER_DOCUMENT]: TRANSFERS_ROUTE,
};

type CostTotal = 'openingCost' | 'receiptCost' | 'issueCost' | 'closingCost';

const TOTALS: readonly { key: CostTotal; label: TranslationKey }[] = [
  { key: 'openingCost', label: 'inventory.opening' },
  { key: 'receiptCost', label: 'inventory.received' },
  { key: 'issueCost', label: 'inventory.issued' },
  { key: 'closingCost', label: 'inventory.closing' },
];

/** On a phone card the document leads and the item follows; the rest shows on wide screens. */
function movementColumns(): readonly Column<StockMovementLine>[] {
  const dimensions = dimensionColumns<StockMovementLine>(EVERY_DIMENSION).map((column) => ({
    ...column,
    role: column.key === 'item' ? ('subtitle' as const) : ('detail' as const),
  }));
  return [
    {
      key: 'dateTime',
      header: translate('inventory.date'),
      value: (line) => formatDateTime(line.dateTime),
      nowrap: true,
      role: 'detail',
    },
    {
      key: 'document',
      header: translate('inventory.document'),
      value: (line) =>
        line.storno
          ? `${line.documentLabel ?? '—'} · ${translate('inventory.storno')}`
          : (line.documentLabel ?? '—'),
      role: 'title',
    },
    ...dimensions,
    {
      key: 'quantity',
      header: translate('inventory.quantity'),
      value: (line) => formatQuantity(line.quantity, line.item?.unitCode),
      align: 'end',
      nowrap: true,
    },
    unitCostColumn<StockMovementLine>((line) => line.unitCost),
    {
      key: 'cost',
      header: translate('inventory.cost'),
      value: (line) => formatMoney(line.cost),
      align: 'end',
      nowrap: true,
      role: 'trailing',
    },
    {
      key: 'lotBalance',
      header: translate('inventory.lotBalance'),
      value: (line) =>
        `${formatQuantity(line.lotBalanceQuantity, line.item?.unitCode)} · ${formatMoney(line.lotBalanceCost)}`,
      align: 'end',
      nowrap: true,
      role: 'detail',
    },
  ];
}

function idOf(value: string | undefined): number | null {
  const id = Number(value);
  return value && Number.isInteger(id) ? id : null;
}

/**
 * Every receipt, issue and storno of a period with its document, oldest first, and what was left
 * of the lot afterwards. Opened from the menu for the current month, or from a balance or turnover
 * line with its period and filters in the query string.
 */
@Component({
  selector: 'app-stock-movements-page',
  imports: [
    CsvExportButton,
    DataList,
    PageHeader,
    PeriodPicker,
    StatTile,
    StockFilters,
    TranslatePipe,
  ],
  template: `
    <app-page-header [title]="'nav.stockMovements' | translate" />

    <app-period-picker [(periodType)]="periodType" [(period)]="period" />
    <app-stock-filters [(query)]="query" [groupable]="false" [lotLabel]="lotLabel()">
      <app-csv-export-button
        [file]="exportFile"
        [fileName]="'stock-movements-' + period().start + '-' + period().end + '.csv'"
        [disabled]="!ready()"
      />
    </app-stock-filters>

    @if (ready()) {
      <section class="tile-grid" [attr.aria-label]="'inventory.costCaption' | translate">
        @for (tile of tiles(); track tile.label) {
          <app-stat-tile [label]="tile.label" [value]="tile.value" />
        }
      </section>
    }

    <app-data-list
      [items]="lines()"
      [columns]="columns"
      [loading]="loading()"
      [emptyMessage]="
        (ready() ? 'inventory.noMovementsInPeriod' : 'inventory.chooseOrganization') | translate
      "
      (rowSelected)="openDocument($event)"
    />
  `,
})
export class StockMovementsPage {
  readonly from = input<string>();
  readonly to = input<string>();
  readonly organization = input<string>();
  readonly warehouse = input<string>();
  readonly item = input<string>();
  readonly lot = input<string>();
  readonly supplier = input<string>();

  private readonly api = inject(StockApi);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly isAdmin = inject(AuthService).isAdmin;
  private readonly defaults = initialStockQuery();

  protected readonly periodType = linkedSignal<PeriodType>(() =>
    this.from() && this.to() ? 'CUSTOM' : DEFAULT_TYPE,
  );
  protected readonly period = linkedSignal<Period>(() => {
    const [start, end] = [this.from(), this.to()];
    return start && end ? { start, end } : periodContaining(DEFAULT_TYPE, new Date());
  });
  protected readonly query = linkedSignal<StockQuery>(() => ({
    ...this.defaults,
    organizationId: idOf(this.organization()) ?? this.defaults.organizationId,
    warehouseId: idOf(this.warehouse()),
    itemId: idOf(this.item()),
    lotId: idOf(this.lot()),
    supplierId: idOf(this.supplier()),
  }));
  protected readonly loading = signal(false);
  protected readonly ready = computed(() => canAsk(this.query(), this.isAdmin()));

  protected readonly report = toSignal(
    combineLatest([toObservable(this.period), toObservable(this.query)]).pipe(
      switchMap(([period, query]) => {
        if (!canAsk(query, this.isAdmin())) {
          return of(EMPTY_REPORT);
        }
        this.loading.set(true);
        return this.api.movements(period, query).pipe(
          catchError((error: unknown) => {
            this.actions.report(error);
            return of(EMPTY_REPORT);
          }),
          finalize(() => this.loading.set(false)),
        );
      }),
    ),
    { initialValue: EMPTY_REPORT },
  );
  protected readonly lines = computed(() => this.report().lines ?? []);
  protected readonly columns = movementColumns();
  protected readonly tiles = computed(() => {
    const report = this.report();
    return TOTALS.map(({ key, label }) => ({
      label: translate(label),
      value: formatMoney(report[key] ?? 0),
    }));
  });
  /** The chosen lot as its movements name it. */
  protected readonly lotLabel = computed(() => {
    const lotId = this.query().lotId;
    return this.lines().find((line) => line.lot?.id === lotId)?.lot?.label ?? null;
  });

  protected readonly exportFile = () => this.api.movementsCsv(this.period(), this.query());

  protected openDocument(line: StockMovementLine): void {
    const route = line.documentType ? DOCUMENT_ROUTES[line.documentType] : undefined;
    if (route && line.documentId !== undefined) {
      void this.router.navigate([route, line.documentId]);
    }
  }
}
