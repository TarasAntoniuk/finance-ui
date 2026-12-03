import { Component, computed, inject, signal } from '@angular/core';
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
import { todayIso } from '../reports/period';
import { dimensionColumns } from './stock-columns';
import { StockFilters } from './stock-filters';
import { canAsk, initialStockQuery } from './stock-query';
import { StockApi, StockBalanceLine, StockBalanceReport, StockDimension } from './stock.api';

const EMPTY_REPORT: StockBalanceReport = { lines: [] };

/** Quantities of different items do not add up, so the column needs the item. */
function balanceColumns(groupBy: readonly StockDimension[]): readonly Column<StockBalanceLine>[] {
  const quantity: Column<StockBalanceLine>[] = groupBy.includes('ITEM')
    ? [
        {
          key: 'quantity',
          header: translate('inventory.quantity'),
          value: (line) => formatQuantity(line.quantity, line.item?.unitCode),
          align: 'end',
          nowrap: true,
        },
      ]
    : [];
  return [
    ...dimensionColumns<StockBalanceLine>(groupBy),
    ...quantity,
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

/** Goods on hand at the end of a date, at cost, by warehouse, item and lot. */
@Component({
  selector: 'app-stock-balances-page',
  imports: [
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
    />
  `,
})
export class StockBalancesPage {
  private readonly api = inject(StockApi);
  private readonly actions = inject(ActionRunner);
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
  protected readonly caption = computed(
    () =>
      `${translatePlural('inventory.linesCount', this.lines().length)} · ${translate('inventory.costCaption')}`,
  );

  protected changeDate(value: string): void {
    if (value) {
      this.date.set(value);
    }
  }
}
