import { TranslatePipe, translate, translatePlural } from '../../core/i18n/translate';
import { activeLocale } from '../../core/i18n/language';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ActionRunner } from '../../core/errors/action-runner';
import { formatCurrencyWhole } from '../../shared/format/money';
import { BarList } from '../../shared/ui/charts/bar-list';
import { FlowChart } from '../../shared/ui/charts/flow-chart';
import { PAYMENTS } from '../banking/bank-documents/bank-document-kinds';
import { typeLabel } from '../banking/bank-documents/bank-document';
import { DashboardData, DashboardSource, TREND_MONTHS } from './dashboard-data';
import { inMonth, lastMonths, monthlyFlows, percentChange, rankBy } from './dashboard-figures';

interface Headline {
  readonly label: string;
  readonly value: string;
  readonly change: string;
}

/** Plain-language overview of the caller's company: cash, money in and out, who pays, where it goes. */
@Component({
  selector: 'app-dashboard-page',
  imports: [FlowChart, BarList, MatButtonModule, MatIconModule, RouterLink, TranslatePipe],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.scss',
})
export class DashboardPage {
  private readonly actions = inject(ActionRunner);
  private readonly today = new Date();
  private readonly months = lastMonths(this.today, TREND_MONTHS);
  private readonly thisMonth = this.months[TREND_MONTHS - 1];
  private readonly lastMonth = this.months[TREND_MONTHS - 2];

  protected readonly monthName = this.today.toLocaleString(activeLocale(), {
    month: 'long',
    year: 'numeric',
  });
  protected readonly source = toSignal(
    inject(DashboardData)
      .load(this.today)
      .pipe(
        map((source): DashboardSource | null => source),
        catchError((error: unknown) => {
          this.actions.report(error);
          return of(null);
        }),
      ),
  );
  protected readonly loading = computed(() => this.source() === undefined);
  protected readonly currency = computed(() => this.source()?.currency ?? 'EUR');
  protected readonly organizationName = computed(
    () => this.source()?.balances.accounts?.[0]?.organizationName ?? '',
  );
  protected readonly flows = computed(() => {
    const source = this.source();
    return source ? monthlyFlows(this.months, source.receipts, source.payments) : [];
  });
  protected readonly headlines = computed<Headline[]>(() => {
    const source = this.source();
    if (!source) {
      return [];
    }
    const [previous, current] = this.flows().slice(-2);
    const cash = source.balances.grandTotalByCurrency?.[source.currency] ?? 0;
    return [
      {
        label: translate('dashboard.cash'),
        value: this.money(cash),
        change: translate('dashboard.cashCaption'),
      },
      {
        label: translate('dashboard.receivedThisMonth'),
        value: this.money(current.received),
        change: describeChange(current.received, previous.received, this.lastMonth.label),
      },
      {
        label: translate('dashboard.paidThisMonth'),
        value: this.money(current.paid),
        change: describeChange(current.paid, previous.paid, this.lastMonth.label),
      },
      {
        label: translate('dashboard.netThisMonth'),
        value: this.money(current.received - current.paid, true),
        change:
          current.received >= current.paid
            ? translate('dashboard.moreIn')
            : translate('dashboard.moreOut'),
      },
    ];
  });
  protected readonly topCustomers = computed(() => {
    const source = this.source();
    return source
      ? rankBy(
          inMonth(source.receipts, this.thisMonth.key),
          (receipt) => receipt.counterparty?.name ?? translate('dashboard.unknownPayer'),
        )
      : [];
  });
  protected readonly spending = computed(() => {
    const source = this.source();
    return source
      ? rankBy(inMonth(source.payments, this.thisMonth.key), (payment) =>
          typeLabel(PAYMENTS, payment.type),
        )
      : [];
  });
  protected readonly drafts = computed(() => this.source()?.drafts ?? 0);
  protected readonly draftsNotice = computed(() =>
    translatePlural('dashboard.draftsWaiting', this.drafts()),
  );
  protected readonly trendCaption = computed(() =>
    translatePlural('dashboard.lastMonths', this.flows().length, { currency: this.currency() }),
  );

  private money(amount: number, signed = false): string {
    const formatted = formatCurrencyWhole(Math.abs(amount), this.currency());
    if (!signed || amount === 0) {
      return formatted;
    }
    return `${amount > 0 ? '+' : '−'}${formatted}`;
  }
}

export function describeChange(current: number, previous: number, previousLabel: string): string {
  const change = percentChange(current, previous);
  if (change === null) {
    return translate('dashboard.noComparison');
  }
  if (change === 0) {
    return translate('dashboard.sameAs', { month: previousLabel });
  }
  return translate('dashboard.changeVs', {
    arrow: change > 0 ? '▲' : '▼',
    percent: Math.abs(change),
    month: previousLabel,
  });
}
