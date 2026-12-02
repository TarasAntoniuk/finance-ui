import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, finalize, of, switchMap } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { formatMoney } from '../../../shared/format/money';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { StatTile } from '../../../shared/ui/stat-tile/stat-tile';
import { OrganizationFilter } from '../../reports/organization-filter';
import { PAYABLES_ROUTE, Payable, payableState, totalsByCurrency } from './settlement';
import { SettlementsApi } from './settlements.api';

export const PAYABLE_COLUMNS: readonly Column<Payable>[] = [
  {
    key: 'counterparty',
    header: 'Counterparty',
    value: (payable) => payable.counterpartyName ?? '—',
    role: 'title',
  },
  {
    key: 'balance',
    header: 'Balance',
    value: (payable) => formatMoney(payable.balance, payable.currencyCode),
    align: 'end',
    nowrap: true,
    role: 'trailing',
  },
  {
    key: 'overdue',
    header: 'Overdue',
    value: (payable) =>
      payable.overdue > 0 ? formatMoney(payable.overdue, payable.currencyCode) : '—',
    align: 'end',
    nowrap: true,
  },
  {
    key: 'items',
    header: 'Open items',
    value: (payable) => `${payable.openItems ?? 0} open`,
    align: 'end',
    role: 'subtitle',
  },
  { key: 'state', header: 'State', value: payableState, role: 'status' },
];

/** What we owe each supplier, per currency; a row opens that supplier's open items. */
@Component({
  selector: 'app-payables-page',
  imports: [DataList, PageHeader, StatTile, OrganizationFilter],
  template: `
    <app-page-header title="Payables" />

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
      [items]="payables()"
      [columns]="columns"
      [loading]="loading()"
      emptyMessage="Nothing owed and no prepayments."
      (rowSelected)="open($event)"
    />
  `,
})
export class PayablesPage {
  private readonly api = inject(SettlementsApi);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);

  protected readonly isAdmin = inject(AuthService).isAdmin;
  protected readonly columns = PAYABLE_COLUMNS;
  protected readonly organizationId = signal<number | null>(null);
  protected readonly loading = signal(false);

  protected readonly payables = toSignal(
    toObservable(this.organizationId).pipe(
      switchMap((organizationId) => {
        this.loading.set(true);
        return this.api.payables(organizationId).pipe(
          catchError((error: unknown) => {
            this.actions.report(error);
            return of([] as readonly Payable[]);
          }),
          finalize(() => this.loading.set(false)),
        );
      }),
    ),
    { initialValue: [] as readonly Payable[] },
  );

  protected readonly tiles = computed(() =>
    totalsByCurrency(this.payables()).map((total) => ({
      label: total.currency,
      value: formatMoney(total.balance),
      caption: total.overdue > 0 ? `${formatMoney(total.overdue)} overdue` : 'Nothing overdue',
    })),
  );

  protected open(payable: Payable): void {
    const organizationId = this.organizationId();
    void this.router.navigate([PAYABLES_ROUTE, payable.counterpartyId], {
      queryParams: {
        name: payable.counterpartyName,
        ...(organizationId === null ? {} : { organization: organizationId }),
      },
    });
  }
}
