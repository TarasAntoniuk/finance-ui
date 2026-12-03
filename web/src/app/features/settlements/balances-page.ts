import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { catchError, finalize, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { formatMoney } from '../../shared/format/money';
import { DataList } from '../../shared/ui/data-list/data-list';
import { PageHeader } from '../../shared/ui/page-header/page-header';
import { StatTile } from '../../shared/ui/stat-tile/stat-tile';
import { StatusBadge } from '../../shared/ui/status-badge/status-badge';
import { CONTRACT_TYPE_LABELS } from '../reference-data/entities/contracts';
import { OrganizationFilter } from '../reports/organization-filter';
import { OPEN_ITEM_COLUMNS } from './open-items-page';
import {
  Balance,
  ContractBalance,
  CounterpartyBalance,
  OpenItem,
  balanceDirection,
  balanceState,
  totalsByCurrency,
} from './settlement';
import { SettlementDocuments } from './settlement-documents';
import { SettlementsApi } from './settlements.api';
import { TranslatePipe, translate } from '../../core/i18n/translate';

/** Inside one contract every document is under that contract, so its column is left out. */
const DOCUMENT_COLUMNS = OPEN_ITEM_COLUMNS.filter((column) => column.key !== 'contract');

/**
 * Balance with each counterparty per currency, broken down by contract and open document. Supplier
 * and customer contracts of one counterparty net out, so amounts say which way they go.
 */
@Component({
  selector: 'app-balances-page',
  imports: [
    DataList,
    MatExpansionModule,
    MatProgressBarModule,
    OrganizationFilter,
    PageHeader,
    StatTile,
    StatusBadge,
    TranslatePipe,
  ],
  template: `
    <app-page-header [title]="'settlements.balancesTitle' | translate" />

    @if (isAdmin()) {
      <div class="toolbar-row">
        <app-organization-filter [(organizationId)]="organizationId" />
      </div>
    }

    @if (tiles().length > 0) {
      <section class="tile-grid" [attr.aria-label]="'reports.totalsByCurrency' | translate">
        @for (tile of tiles(); track tile.label) {
          <app-stat-tile [label]="tile.label" [value]="tile.value" [caption]="tile.caption" />
        }
      </section>
    }

    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    } @else if (balances().length === 0) {
      <p class="balances__empty">{{ 'settlements.nothingOwed' | translate }}</p>
    }

    <mat-accordion multi>
      @for (counterparty of balances(); track counterpartyKey(counterparty)) {
        <mat-expansion-panel>
          <mat-expansion-panel-header>
            <mat-panel-title>{{ counterparty.counterpartyName }}</mat-panel-title>
            <mat-panel-description class="balances__summary">
              <span class="balances__amount">{{
                amount(counterparty, counterparty.currencyCode)
              }}</span>
              <app-status-badge [status]="state(counterparty)" />
            </mat-panel-description>
          </mat-expansion-panel-header>

          @for (contract of counterparty.contracts; track contract.contractId) {
            <section class="contract" [attr.aria-label]="contractTitle(contract)">
              <header class="contract__header">
                <h3>{{ contractTitle(contract) }}</h3>
                <span class="balances__amount">{{
                  amount(contract, counterparty.currencyCode)
                }}</span>
              </header>
              <app-data-list
                [items]="contract.documents"
                [columns]="columns"
                [emptyMessage]="'settlements.noOpenDocuments' | translate"
                (rowSelected)="openDocument($event)"
              />
            </section>
          }
        </mat-expansion-panel>
      }
    </mat-accordion>
  `,
  styles: `
    .balances__empty {
      color: var(--mat-sys-on-surface-variant);
    }
    .balances__summary {
      justify-content: flex-end;
      align-items: center;
      gap: 12px;
    }
    .balances__amount {
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .contract + .contract {
      margin-top: 16px;
    }
    .contract__header {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .contract__header h3 {
      margin: 0;
      font: var(--mat-sys-title-small);
    }
  `,
})
export class BalancesPage {
  private readonly api = inject(SettlementsApi);
  private readonly actions = inject(ActionRunner);
  private readonly documents = inject(SettlementDocuments);

  protected readonly isAdmin = inject(AuthService).isAdmin;
  protected readonly columns = DOCUMENT_COLUMNS;
  protected readonly organizationId = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly state = balanceState;

  protected readonly balances = toSignal(
    toObservable(this.organizationId).pipe(
      switchMap((organizationId) => {
        this.loading.set(true);
        return this.api.balances(organizationId).pipe(
          catchError((error: unknown) => {
            this.actions.report(error);
            return of([] as readonly CounterpartyBalance[]);
          }),
          finalize(() => this.loading.set(false)),
        );
      }),
    ),
    { initialValue: [] as readonly CounterpartyBalance[] },
  );

  protected readonly tiles = computed(() =>
    totalsByCurrency(this.balances()).map((total) => ({
      label: total.currency,
      value: formatMoney(Math.abs(total.balance)),
      caption: translate('settlements.net', { direction: balanceDirection(total.balance) }),
    })),
  );

  protected counterpartyKey(counterparty: CounterpartyBalance): string {
    return `${counterparty.counterpartyId}:${counterparty.currencyCode}`;
  }

  protected contractTitle(contract: ContractBalance): string {
    const type = contract.contractType ? CONTRACT_TYPE_LABELS[contract.contractType] : '';
    const number = contract.contractNumber ?? `#${contract.contractId}`;
    return [translate('settlements.contract', { number }), type].filter(Boolean).join(' · ');
  }

  /** The net amount and which way it goes, and what of it is overdue when anything is. */
  protected amount(balance: Balance, currencyCode: string): string {
    if (balance.balance === 0) {
      return balanceDirection(0);
    }
    const net = translate('settlements.amountDirection', {
      amount: formatMoney(Math.abs(balance.balance), currencyCode),
      direction: balanceDirection(balance.balance),
    });
    return balance.overdue === 0
      ? net
      : `${net} · ${translate('settlements.overdueAmount', {
          amount: formatMoney(Math.abs(balance.overdue), currencyCode),
        })}`;
  }

  protected openDocument(item: OpenItem): Promise<void> {
    return this.documents.open(item);
  }
}
