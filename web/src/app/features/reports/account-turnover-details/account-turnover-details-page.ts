import { Component, computed, inject, input, numberAttribute } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { formatDate, formatDateTime } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { StatTile } from '../../../shared/ui/stat-tile/stat-tile';
import { DETAILS_ROUTE } from '../account-turnovers/account-turnovers-page';
import { Movement, ReportsApi, TurnoverDetails } from '../reports.api';
import { TranslatePipe, translate } from '../../../core/i18n/translate';

const DOCUMENT_NAMES: Readonly<Record<string, string>> = {
  BankReceipt: translate('reports.documentTypes.BankReceipt'),
  BankPayment: translate('reports.documentTypes.BankPayment'),
};

export function movementColumns(currency: () => string): readonly Column<Movement>[] {
  const money = (amount: number) => (amount ? formatMoney(amount, currency()) : '—');
  return [
    {
      key: 'date',
      header: translate('field.date'),
      value: (movement) => formatDateTime(movement.documentDate),
      role: 'subtitle',
      nowrap: true,
    },
    {
      key: 'document',
      header: translate('reports.document'),
      value: (movement) =>
        translate('reports.documentRef', {
          document: DOCUMENT_NAMES[movement.documentType] ?? movement.documentType,
          id: movement.documentId,
        }),
      role: 'title',
      nowrap: true,
    },
    {
      key: 'description',
      header: translate('field.description'),
      value: (movement) => movement.description ?? '—',
    },
    {
      key: 'debit',
      header: translate('reports.in'),
      value: (movement) => money(movement.debit),
      align: 'end',
    },
    {
      key: 'credit',
      header: translate('reports.out'),
      value: (movement) => money(movement.credit),
      align: 'end',
    },
    {
      key: 'balance',
      header: translate('reports.balance'),
      value: (movement) => formatMoney(movement.runningBalance, currency()),
      align: 'end',
    },
    {
      key: 'change',
      header: translate('reports.change'),
      value: (movement) =>
        movement.debit
          ? `+${formatMoney(movement.debit, currency())}`
          : `−${formatMoney(movement.credit, currency())}`,
      role: 'trailing',
      desktop: false,
    },
  ];
}

@Component({
  selector: 'app-account-turnover-details-page',
  imports: [DataList, StatTile, MatButtonModule, MatIconModule, RouterLink, TranslatePipe],
  templateUrl: './account-turnover-details-page.html',
  styles: `
    .details-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;
    }
    .details-header h1 {
      margin: 0;
      font: var(--mat-sys-title-large);
      overflow-wrap: anywhere;
    }
    .details-header p {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class AccountTurnoverDetailsPage {
  private readonly api = inject(ReportsApi);
  private readonly actions = inject(ActionRunner);

  /** Route parameter and query parameters, bound by the router. */
  readonly accountId = input.required({ transform: numberAttribute });
  readonly start = input.required<string>();
  readonly end = input.required<string>();
  readonly organization = input.required({ transform: numberAttribute });

  protected readonly backRoute = DETAILS_ROUTE;
  protected readonly loading = computed(() => this.details() === undefined);
  private readonly request = computed(() => ({
    accountId: this.accountId(),
    period: { start: this.start(), end: this.end() },
    organizationId: this.organization(),
  }));

  protected readonly details = toSignal(
    toObservable(this.request).pipe(
      switchMap((request) =>
        this.api.turnoverDetails(request.accountId, request.period, request.organizationId).pipe(
          catchError((error: unknown) => {
            this.actions.report(error);
            return of(null);
          }),
        ),
      ),
    ),
  );
  protected readonly currency = computed(() => this.details()?.currency ?? '');
  protected readonly columns = movementColumns(this.currency);
  protected readonly movements = computed(() => this.details()?.movements ?? []);
  protected readonly periodLabel = computed(
    () => `${formatDate(this.start())} – ${formatDate(this.end())}`,
  );
  protected readonly tiles = computed(() => tilesFor(this.details() ?? null));
}

function tilesFor(details: TurnoverDetails | null) {
  if (!details) {
    return [];
  }
  const sum = (pick: (movement: Movement) => number) =>
    details.movements.reduce((total, movement) => total + pick(movement), 0);
  const tile = (label: string, amount: number) => ({
    label: translate('reports.tile', { label, currency: details.currency }),
    value: formatMoney(amount),
  });
  return [
    tile(translate('reports.opening'), details.openingBalance),
    tile(
      translate('reports.in'),
      sum((movement) => movement.debit),
    ),
    tile(
      translate('reports.out'),
      sum((movement) => movement.credit),
    ),
    tile(translate('reports.closing'), details.closingBalance),
  ];
}
