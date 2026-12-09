import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, finalize, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { TranslatePipe, TranslationKey, translate } from '../../core/i18n/translate';
import { formatMoney } from '../../shared/format/money';
import { Column } from '../../shared/ui/data-list/column';
import { DataList } from '../../shared/ui/data-list/data-list';
import { PageHeader } from '../../shared/ui/page-header/page-header';
import { StatTile } from '../../shared/ui/stat-tile/stat-tile';
import { Period, PeriodType, periodContaining } from '../reports/period';
import { PeriodPicker } from '../reports/period-picker';
import { CsvExportButton } from './csv-export-button';
import {
  MOVEMENTS_ROUTE,
  dimensionColumns,
  movementsParams,
  quantitiesByUnit,
  stockAmount,
  unitCostColumn,
} from './stock-columns';
import { StockFilters } from './stock-filters';
import { canAsk, initialStockQuery } from './stock-query';
import { StockApi, StockDimension, StockTurnoverLine, StockTurnoverReport } from './stock.api';

const EMPTY_REPORT: StockTurnoverReport = { lines: [] };
const DEFAULT_TYPE = 'MONTH';

type Stage = 'opening' | 'receipt' | 'issue' | 'closing';

type UnitTotal = NonNullable<StockTurnoverReport['quantityByUnit']>[number];

const STAGES: readonly { stage: Stage; label: TranslationKey }[] = [
  { stage: 'opening', label: 'inventory.opening' },
  { stage: 'receipt', label: 'inventory.received' },
  { stage: 'issue', label: 'inventory.issued' },
  { stage: 'closing', label: 'inventory.closing' },
];

function turnoverColumns(groupBy: readonly StockDimension[]): readonly Column<StockTurnoverLine>[] {
  const withQuantity = groupBy.includes('ITEM');
  const stageColumns = STAGES.map(({ stage, label }): Column<StockTurnoverLine> => ({
    key: stage,
    header: translate(label),
    value: (line) =>
      stockAmount(line, line[`${stage}Quantity`], line[`${stage}Cost`], withQuantity),
    align: 'end',
    nowrap: true,
    role: stage === 'closing' ? 'trailing' : undefined,
  }));
  const unitCost = withQuantity
    ? [unitCostColumn<StockTurnoverLine>((line) => line.closingUnitCost)]
    : [];
  return [...dimensionColumns<StockTurnoverLine>(groupBy), ...stageColumns, ...unitCost];
}

/** Opening, received, issued and closing stock for a period, at cost; a line opens its movements. */
@Component({
  selector: 'app-stock-turnovers-page',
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
    <app-page-header [title]="'nav.stockTurnovers' | translate" />

    <app-period-picker [(periodType)]="periodType" [(period)]="period" />
    <app-stock-filters [(query)]="query">
      <app-csv-export-button
        [file]="exportFile"
        [fileName]="'stock-turnovers-' + period().start + '-' + period().end + '.csv'"
        [disabled]="!ready()"
      />
    </app-stock-filters>

    @if (ready()) {
      <section class="tile-grid" [attr.aria-label]="'inventory.costCaption' | translate">
        @for (tile of tiles(); track tile.label) {
          <app-stat-tile [label]="tile.label" [value]="tile.value" [caption]="tile.caption" />
        }
      </section>
    }

    <app-data-list
      [items]="lines()"
      [columns]="columns()"
      [loading]="loading()"
      [emptyMessage]="
        (ready() ? 'inventory.noMovements' : 'inventory.chooseOrganization') | translate
      "
      (rowSelected)="openMovements($event)"
    />
  `,
})
export class StockTurnoversPage {
  private readonly api = inject(StockApi);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly isAdmin = inject(AuthService).isAdmin;

  protected readonly periodType = signal<PeriodType>(DEFAULT_TYPE);
  protected readonly period = signal<Period>(periodContaining(DEFAULT_TYPE, new Date()));
  protected readonly query = signal(initialStockQuery());
  protected readonly loading = signal(false);
  protected readonly ready = computed(() => canAsk(this.query(), this.isAdmin()));

  protected readonly report = toSignal(
    combineLatest([toObservable(this.period), toObservable(this.query)]).pipe(
      switchMap(([period, query]) => {
        if (!canAsk(query, this.isAdmin())) {
          return of(EMPTY_REPORT);
        }
        this.loading.set(true);
        return this.api.turnovers(period, query).pipe(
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
  protected readonly columns = computed(() => turnoverColumns(this.query().groupBy));
  protected readonly tiles = computed(() => {
    const report = this.report();
    const units = report.quantityByUnit ?? [];
    return STAGES.map(({ stage, label }) => ({
      label: translate(label),
      value: formatMoney(report[`${stage}Cost`] ?? 0),
      caption: quantitiesByUnit(units, (total: UnitTotal) => total[`${stage}Quantity`]),
    }));
  });

  protected readonly exportFile = () => this.api.turnoversCsv(this.period(), this.query());

  protected openMovements(line: StockTurnoverLine): void {
    void this.router.navigate([MOVEMENTS_ROUTE], {
      queryParams: movementsParams(line, this.period(), this.query()),
    });
  }
}
