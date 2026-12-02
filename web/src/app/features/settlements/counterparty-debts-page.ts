import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, finalize, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { formatMoney } from '../../shared/format/money';
import { Column } from '../../shared/ui/data-list/column';
import { DataList } from '../../shared/ui/data-list/data-list';
import { PageHeader } from '../../shared/ui/page-header/page-header';
import { StatTile } from '../../shared/ui/stat-tile/stat-tile';
import { OrganizationFilter } from '../reports/organization-filter';
import { CounterpartyDebt, SETTLEMENT_SIDE, debtState, totalsByCurrency } from './settlement';
import { SettlementsApi } from './settlements.api';

export const DEBT_COLUMNS: readonly Column<CounterpartyDebt>[] = [
  {
    key: 'counterparty',
    header: 'Counterparty',
    value: (debt) => debt.counterpartyName ?? '—',
    role: 'title',
  },
  {
    key: 'balance',
    header: 'Balance',
    value: (debt) => formatMoney(debt.balance, debt.currencyCode),
    align: 'end',
    nowrap: true,
    role: 'trailing',
  },
  {
    key: 'overdue',
    header: 'Overdue',
    value: (debt) => (debt.overdue > 0 ? formatMoney(debt.overdue, debt.currencyCode) : '—'),
    align: 'end',
    nowrap: true,
  },
  {
    key: 'items',
    header: 'Open items',
    value: (debt) => `${debt.openItems ?? 0} open`,
    align: 'end',
    role: 'subtitle',
  },
  { key: 'state', header: 'State', value: debtState, role: 'status' },
];

/**
 * Payables or receivables, chosen by the route through SETTLEMENT_SIDE: one row per counterparty
 * and currency, opening that counterparty's open items.
 */
@Component({
  selector: 'app-counterparty-debts-page',
  imports: [DataList, PageHeader, StatTile, OrganizationFilter],
  template: `
    <app-page-header [title]="side.title" />

    @if (isAdmin()) {
      <div class="toolbar-row">
        <app-organization-filter [(organizationId)]="organizationId" />
      </div>
    }

    @if (tiles().length > 0) {
      <section class="tile-grid" aria-label="Totals by currency">
        @for (tile of tiles(); track tile.label) {
          <app-stat-tile [label]="tile.label" [value]="tile.value" [caption]="tile.caption" />
        }
      </section>
    }

    <app-data-list
      [items]="debts()"
      [columns]="columns"
      [loading]="loading()"
      [emptyMessage]="side.emptyMessage"
      (rowSelected)="open($event)"
    />
  `,
})
export class CounterpartyDebtsPage {
  private readonly api = inject(SettlementsApi);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);

  protected readonly side = inject(SETTLEMENT_SIDE);
  protected readonly isAdmin = inject(AuthService).isAdmin;
  protected readonly columns = DEBT_COLUMNS;
  protected readonly organizationId = signal<number | null>(null);
  protected readonly loading = signal(false);

  protected readonly debts = toSignal(
    toObservable(this.organizationId).pipe(
      switchMap((organizationId) => {
        this.loading.set(true);
        return this.api.debts(this.side, organizationId).pipe(
          catchError((error: unknown) => {
            this.actions.report(error);
            return of([] as readonly CounterpartyDebt[]);
          }),
          finalize(() => this.loading.set(false)),
        );
      }),
    ),
    { initialValue: [] as readonly CounterpartyDebt[] },
  );

  protected readonly tiles = computed(() =>
    totalsByCurrency(this.debts()).map((total) => ({
      label: total.currency,
      value: formatMoney(total.balance),
      caption: total.overdue > 0 ? `${formatMoney(total.overdue)} overdue` : 'Nothing overdue',
    })),
  );

  protected open(debt: CounterpartyDebt): void {
    const organizationId = this.organizationId();
    void this.router.navigate([this.side.route, debt.counterpartyId], {
      queryParams: {
        name: debt.counterpartyName,
        ...(organizationId === null ? {} : { organization: organizationId }),
      },
    });
  }
}
