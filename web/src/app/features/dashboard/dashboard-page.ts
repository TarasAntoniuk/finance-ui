import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { DataList } from '../../shared/ui/data-list/data-list';
import { StatTile } from '../../shared/ui/stat-tile/stat-tile';
import { BALANCE_COLUMNS } from '../reports/account-balances/account-balances-page';
import { currencyTotals } from '../reports/currency-totals';
import { todayIso } from '../reports/period';
import { BalanceItem, BalanceReport, ReportsApi } from '../reports/reports.api';

export const DASHBOARD_ACCOUNT_LIMIT = 8;

/** Largest balances first, by absolute value, so overdrafts are not hidden. */
export function topAccounts(accounts: readonly BalanceItem[]): BalanceItem[] {
  return [...accounts]
    .sort((a, b) => Math.abs(b.balance ?? 0) - Math.abs(a.balance ?? 0))
    .slice(0, DASHBOARD_ACCOUNT_LIMIT);
}

/**
 * Current balances of the caller's own organization. An admin is unrestricted on the
 * server, so the request is scoped explicitly to keep the dashboard about one company.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [StatTile, DataList, MatButtonModule, RouterLink],
  template: `
    <h1 class="dashboard__title">Dashboard</h1>
    <p class="dashboard__subtitle">Balances today</p>

    @if (report(); as current) {
      <section class="tile-grid" aria-label="Balances by currency">
        @for (total of totals(); track total.currency) {
          <app-stat-tile [label]="total.currency" [value]="total.amount" />
        } @empty {
          <app-stat-tile label="No balances yet" value="—" />
        }
      </section>

      <h2 class="dashboard__section">Accounts</h2>
      <app-data-list [items]="accounts()" [columns]="columns" emptyMessage="No accounts yet." />
      @if (hiddenCount() > 0) {
        <p class="dashboard__more">
          Showing {{ accounts().length }} of {{ current.accounts?.length }} accounts.
          <a mat-button routerLink="/reports/account-balances">All balances</a>
        </p>
      }
    } @else {
      <section class="tile-grid">
        <app-stat-tile label="Balances" value="…" />
      </section>
    }
  `,
  styles: `
    .dashboard__title {
      margin: 0;
      font: var(--mat-sys-headline-small);
    }
    .dashboard__subtitle {
      margin: 4px 0 16px;
      color: var(--mat-sys-on-surface-variant);
    }
    .dashboard__section {
      margin: 8px 0 12px;
      font: var(--mat-sys-title-medium);
    }
    .dashboard__more {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class DashboardPage {
  private readonly actions = inject(ActionRunner);
  private readonly organizationId = inject(AuthService).currentUser()?.organizationId ?? null;

  protected readonly columns = BALANCE_COLUMNS;
  protected readonly report = toSignal(
    inject(ReportsApi)
      .balances(todayIso(), this.organizationId)
      .pipe(
        catchError((error: unknown) => {
          this.actions.report(error);
          return of<BalanceReport>({ accounts: [] });
        }),
      ),
  );
  protected readonly totals = computed(() => currencyTotals(this.report()?.grandTotalByCurrency));
  protected readonly accounts = computed(() => topAccounts(this.report()?.accounts ?? []));
  protected readonly hiddenCount = computed(
    () => (this.report()?.accounts?.length ?? 0) - this.accounts().length,
  );
}
