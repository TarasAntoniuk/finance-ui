import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { catchError, combineLatest, finalize, of, switchMap } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { formatDate } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { StatTile } from '../../../shared/ui/stat-tile/stat-tile';
import { OrganizationFilter } from '../organization-filter';
import { PERIOD_TYPES, Period, PeriodType, periodContaining, shiftPeriod } from '../period';
import { ReportsApi, TurnoverReport, TurnoverSummary } from '../reports.api';
import { TurnoverFilters } from './turnover-filters';
import { TranslatePipe, translate } from '../../../core/i18n/translate';

export const DETAILS_ROUTE = '/reports/account-turnovers';

const money = (amount: number | undefined, row: TurnoverSummary) =>
  formatMoney(amount, row.currencyCode);

export const TURNOVER_COLUMNS: readonly Column<TurnoverSummary>[] = [
  {
    key: 'account',
    header: translate('field.account'),
    value: (row) => row.accountNumber ?? '—',
    role: 'title',
    nowrap: true,
  },
  {
    key: 'organization',
    header: translate('field.organization'),
    value: (row) => row.organizationName ?? '—',
    role: 'subtitle',
  },
  {
    key: 'opening',
    header: translate('reports.opening'),
    value: (row) => money(row.openingBalance, row),
    align: 'end',
  },
  {
    key: 'debit',
    header: translate('reports.debit'),
    value: (row) => money(row.debitTurnover, row),
    align: 'end',
  },
  {
    key: 'credit',
    header: translate('reports.credit'),
    value: (row) => money(row.creditTurnover, row),
    align: 'end',
  },
  {
    key: 'closing',
    header: translate('reports.closing'),
    value: (row) => money(row.closingBalance, row),
    align: 'end',
    role: 'trailing',
  },
  {
    key: 'count',
    header: translate('reports.movements'),
    value: (row) => String(row.transactionCount ?? 0),
    align: 'end',
  },
];

const EMPTY_REPORT: TurnoverReport = { accounts: [] };
const DEFAULT_TYPE: Exclude<PeriodType, 'CUSTOM'> = 'MONTH';

interface TotalTile {
  readonly currency: string;
  readonly closing: string;
  readonly caption: string;
}

@Component({
  selector: 'app-account-turnovers-page',
  imports: [
    PageHeader,
    DataList,
    StatTile,
    OrganizationFilter,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
  ],
  templateUrl: './account-turnovers-page.html',
  styles: `
    .period-nav {
      display: flex;
      align-items: center;
      gap: 4px;
      font: var(--mat-sys-title-medium);
    }
    .period-types {
      display: block;
      margin-bottom: 8px;
    }
    .custom-range mat-form-field {
      max-width: 180px;
    }
  `,
})
export class AccountTurnoversPage {
  private readonly api = inject(ReportsApi);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);

  protected readonly columns = TURNOVER_COLUMNS;
  protected readonly periodTypes = PERIOD_TYPES;
  private readonly filters = inject(TurnoverFilters);
  protected readonly periodType = this.filters.periodType;
  protected readonly period = this.filters.period;
  protected readonly organizationId = this.filters.organizationId;
  protected readonly loading = signal(false);
  protected readonly periodLabel = computed(
    () => `${formatDate(this.period().start)} – ${formatDate(this.period().end)}`,
  );

  protected readonly report = toSignal(
    combineLatest([toObservable(this.period), toObservable(this.organizationId)]).pipe(
      switchMap(([period, organizationId]) => {
        this.loading.set(true);
        return this.api.turnovers(period, organizationId).pipe(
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
  protected readonly accounts = computed(() => this.report().accounts ?? []);
  protected readonly totals = computed<TotalTile[]>(() =>
    Object.entries(this.report().summaryByCurrency ?? {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, total]) => ({
        currency,
        closing: formatMoney(total.totalClosingBalance),
        caption: translate('reports.inOut', {
          in: formatMoney(total.totalDebitTurnover),
          out: formatMoney(total.totalCreditTurnover),
        }),
      })),
  );

  protected choosePeriodType(type: PeriodType | undefined): void {
    const chosen = type ?? DEFAULT_TYPE;
    this.periodType.set(chosen);
    if (chosen !== 'CUSTOM') {
      this.period.set(periodContaining(chosen, new Date()));
    }
  }

  protected move(direction: -1 | 1): void {
    const type = this.periodType();
    if (type !== 'CUSTOM') {
      this.period.set(shiftPeriod(type, this.period().start, direction));
    }
  }

  protected setCustomBound(bound: keyof Period, value: string): void {
    if (value) {
      this.period.update((period) => ({ ...period, [bound]: value }));
    }
  }

  protected openDetails(row: TurnoverSummary): void {
    if (row.accountId === undefined || row.organizationId === undefined) {
      return;
    }
    void this.router.navigate([DETAILS_ROUTE, row.accountId], {
      queryParams: {
        start: this.period().start,
        end: this.period().end,
        organization: row.organizationId,
      },
    });
  }
}
