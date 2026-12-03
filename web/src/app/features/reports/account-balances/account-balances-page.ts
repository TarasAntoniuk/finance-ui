import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { catchError, combineLatest, finalize, of, switchMap } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { formatDate } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { StatTile } from '../../../shared/ui/stat-tile/stat-tile';
import { currencyTotals } from '../currency-totals';
import { OrganizationFilter } from '../organization-filter';
import { todayIso } from '../period';
import { BalanceItem, BalanceReport, ReportsApi } from '../reports.api';
import { TranslatePipe, translate } from '../../../core/i18n/translate';

export const BALANCE_COLUMNS: readonly Column<BalanceItem>[] = [
  {
    key: 'account',
    header: translate('field.account'),
    value: (item) => item.accountNumber ?? '—',
    role: 'title',
    nowrap: true,
  },
  { key: 'bank', header: translate('field.bank'), value: (item) => item.bankName ?? '—' },
  {
    key: 'organization',
    header: translate('field.organization'),
    value: (item) => item.organizationName ?? '—',
    role: 'subtitle',
  },
  {
    key: 'last',
    header: translate('reports.lastMovement'),
    value: (item) => formatDate(item.lastTransactionDate),
  },
  {
    key: 'balance',
    header: translate('reports.balance'),
    value: (item) => formatMoney(item.balance, item.currencyCode),
    align: 'end',
    role: 'trailing',
  },
];

const EMPTY_REPORT: BalanceReport = { accounts: [] };

@Component({
  selector: 'app-account-balances-page',
  imports: [
    PageHeader,
    DataList,
    StatTile,
    OrganizationFilter,
    MatFormFieldModule,
    MatInputModule,
    TranslatePipe,
  ],
  templateUrl: './account-balances-page.html',
})
export class AccountBalancesPage {
  private readonly api = inject(ReportsApi);
  private readonly actions = inject(ActionRunner);

  protected readonly columns = BALANCE_COLUMNS;
  protected readonly asOfDate = signal(todayIso());
  protected readonly organizationId = signal<number | null>(null);
  protected readonly loading = signal(false);

  protected readonly report = toSignal(
    combineLatest([toObservable(this.asOfDate), toObservable(this.organizationId)]).pipe(
      switchMap(([date, organizationId]) => {
        this.loading.set(true);
        return this.api.balances(date, organizationId).pipe(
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
  protected readonly totals = computed(() => currencyTotals(this.report().grandTotalByCurrency));

  protected changeDate(value: string): void {
    if (value) {
      this.asOfDate.set(value);
    }
  }
}
