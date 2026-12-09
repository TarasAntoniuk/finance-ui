import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { catchError, combineLatest, finalize, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { TranslatePipe, translate, translatePlural } from '../../core/i18n/translate';
import { formatQuantity } from '../../shared/format/item-codes';
import { formatMoney } from '../../shared/format/money';
import { Column } from '../../shared/ui/data-list/column';
import { DataList } from '../../shared/ui/data-list/data-list';
import { PageHeader } from '../../shared/ui/page-header/page-header';
import { StatTile } from '../../shared/ui/stat-tile/stat-tile';
import { Period, todayIso } from '../reports/period';
import { CsvExportButton } from './csv-export-button';
import {
  MOVEMENTS_ROUTE,
  dimensionColumns,
  movementsParams,
  quantitiesByUnit,
  unitCostColumn,
} from './stock-columns';
import { StockFilters } from './stock-filters';
import { canAsk, initialStockQuery } from './stock-query';
import { StockApi, StockBalanceLine, StockBalanceReport, StockDimension } from './stock.api';

const EMPTY_REPORT: StockBalanceReport = { lines: [] };
/** `yyyy-MM` of a `yyyy-MM-dd` date. */
const MONTH_PREFIX = 7;

/** Quantities and unit costs of different items do not add up, so those columns need the item. */
function balanceColumns(groupBy: readonly StockDimension[]): readonly Column<StockBalanceLine>[] {
  const perItem: Column<StockBalanceLine>[] = groupBy.includes('ITEM')
    ? [
        {
          key: 'quantity',
          header: translate('inventory.quantity'),
          value: (line) => formatQuantity(line.quantity, line.item?.unitCode),
          align: 'end',
          nowrap: true,
        },
        unitCostColumn<StockBalanceLine>((line) => line.unitCost),
      ]
    : [];
  return [
    ...dimensionColumns<StockBalanceLine>(groupBy),
    ...perItem,
    {
      key: 'cost',
      header: translate('inventory.cost'),
      value: (line) => formatMoney(line.cost),
      align: 'end',
      role: 'trailing',
      nowrap: true,
    },
  ];
}

/**
 * Goods on hand at the end of a date, at cost, by warehouse, item and lot. A line opens the
 * movements behind it, from the start of the month.
 */
@Component({
  selector: 'app-stock-balances-page',
  imports: [
    CsvExportButton,
    DataList,
    MatFormFieldModule,
    MatInputModule,
    PageHeader,
    StatTile,
    StockFilters,
    TranslatePipe,
  ],
  template: `
    <app-page-header [title]="'nav.stockBalances' | translate" />

    <app-stock-filters [(query)]="query">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'inventory.balancesOn' | translate }}</mat-label>
        <input
          matInput
          type="date"
          [value]="date()"
          (change)="changeDate($any($event.target).value)"
        />
      </mat-form-field>
      <app-csv-export-button
        [file]="exportFile"
        [fileName]="'stock-balances-' + date() + '.csv'"
        [disabled]="!ready()"
      />
    </app-stock-filters>

    @if (ready()) {
      <section class="tile-grid" [attr.aria-label]="'inventory.stockValue' | translate">
        <app-stat-tile
          [label]="'inventory.stockValue' | translate"
          [value]="totalCost()"
          [caption]="caption()"
        />
      </section>
    }

    <app-data-list
      [items]="lines()"
      [columns]="columns()"
      [loading]="loading()"
      [emptyMessage]="(ready() ? 'inventory.noStock' : 'inventory.chooseOrganization') | translate"
      (rowSelected)="openMovements($event)"
    />
  `,
})
export class StockBalancesPage {
  private readonly api = inject(StockApi);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly isAdmin = inject(AuthService).isAdmin;

  protected readonly date = signal(todayIso());
  protected readonly query = signal(initialStockQuery());
  protected readonly loading = signal(false);
  protected readonly ready = computed(() => canAsk(this.query(), this.isAdmin()));

  protected readonly report = toSignal(
    combineLatest([toObservable(this.date), toObservable(this.query)]).pipe(
      switchMap(([date, query]) => {
        if (!canAsk(query, this.isAdmin())) {
          return of(EMPTY_REPORT);
        }
        this.loading.set(true);
        return this.api.balances(date, query).pipe(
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
  protected readonly columns = computed(() => balanceColumns(this.query().groupBy));
  protected readonly totalCost = computed(() => formatMoney(this.report().totalCost ?? 0));
  protected readonly caption = computed(() =>
    [
      translatePlural('inventory.linesCount', this.lines().length),
      quantitiesByUnit(this.report().quantityByUnit ?? [], (total) => total.quantity),
      translate('inventory.costCaption'),
    ]
      .filter(Boolean)
      .join(' · '),
  );

  protected readonly exportFile = () => this.api.balancesCsv(this.date(), this.query());

  protected openMovements(line: StockBalanceLine): void {
    const date = this.date();
    const period: Period = { start: `${date.slice(0, MONTH_PREFIX)}-01`, end: date };
    void this.router.navigate([MOVEMENTS_ROUTE], {
      queryParams: movementsParams(line, period, this.query()),
    });
  }

  protected changeDate(value: string): void {
    if (value) {
      this.date.set(value);
    }
  }
}
