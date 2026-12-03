import { Component, inject, input, numberAttribute, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, finalize, map, of, switchMap } from 'rxjs';
import { ActionRunner } from '../../core/errors/action-runner';
import { formatDate } from '../../shared/format/date-time';
import { formatMoney } from '../../shared/format/money';
import { Column } from '../../shared/ui/data-list/column';
import { DataList } from '../../shared/ui/data-list/data-list';
import { OpenItem, SETTLEMENT_SIDE, documentLabel, openItemState } from './settlement';
import { SettlementDocuments } from './settlement-documents';
import { SettlementsApi } from './settlements.api';
import { TranslatePipe, translate } from '../../core/i18n/translate';

export const OPEN_ITEM_COLUMNS: readonly Column<OpenItem>[] = [
  {
    key: 'document',
    header: translate('settlements.document'),
    value: documentLabel,
    role: 'title',
  },
  {
    key: 'date',
    header: translate('settlements.documentDate'),
    value: (item) => formatDate(item.documentDate),
    role: 'subtitle',
  },
  { key: 'due', header: translate('invoices.dueDate'), value: (item) => formatDate(item.dueDate) },
  {
    key: 'contract',
    header: translate('field.contract'),
    value: (item) => item.contractNumber ?? '—',
  },
  {
    key: 'amount',
    header: translate('settlements.openAmount'),
    value: (item) => formatMoney(Math.abs(item.openAmount), item.currencyCode),
    align: 'end',
    nowrap: true,
    role: 'trailing',
  },
  { key: 'state', header: translate('settlements.state'), value: openItemState, role: 'status' },
];

/** Unpaid invoices and unused advances of one counterparty on the route's side, oldest first. */
@Component({
  selector: 'app-open-items-page',
  imports: [DataList, MatButtonModule, MatIconModule, RouterLink, TranslatePipe],
  template: `
    <header class="details-header">
      <a
        mat-icon-button
        [routerLink]="backRoute"
        [queryParams]="backQuery()"
        [attr.aria-label]="'action.back' | translate: { page: side.title }"
      >
        <mat-icon>arrow_back</mat-icon>
      </a>
      <div>
        <h1>{{ name() || ('settlements.counterpartyFallback' | translate) }}</h1>
        <p>{{ 'settlements.openItemsSubtitle' | translate }}</p>
      </div>
    </header>

    <app-data-list
      [items]="items()"
      [columns]="columns"
      [loading]="loading()"
      [emptyMessage]="'settlements.nothingOpen' | translate"
      (rowSelected)="openDocument($event)"
    />
  `,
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
export class OpenItemsPage {
  private readonly api = inject(SettlementsApi);
  private readonly actions = inject(ActionRunner);
  private readonly documents = inject(SettlementDocuments);

  /** Route parameter and query parameters, bound by the router. */
  readonly counterpartyId = input.required({ transform: numberAttribute });
  readonly name = input<string>();
  readonly organization = input(null, {
    transform: (value: unknown) =>
      value === undefined || value === null ? null : numberAttribute(value),
  });

  protected readonly side = inject(SETTLEMENT_SIDE);
  protected readonly backRoute = this.side.route;
  protected readonly columns = OPEN_ITEM_COLUMNS;
  protected readonly loading = signal(false);

  protected readonly items = toSignal(
    combineLatest([toObservable(this.counterpartyId), toObservable(this.organization)]).pipe(
      switchMap(([counterpartyId, organizationId]) => {
        this.loading.set(true);
        return this.api.openItems(counterpartyId, organizationId).pipe(
          map((items) => items.filter((item) => item.contractType === this.side.contractType)),
          catchError((error: unknown) => {
            this.actions.report(error);
            return of([] as readonly OpenItem[]);
          }),
          finalize(() => this.loading.set(false)),
        );
      }),
    ),
    { initialValue: [] as readonly OpenItem[] },
  );

  protected backQuery(): Record<string, number> {
    const organization = this.organization();
    return organization === null ? {} : { organization };
  }

  protected openDocument(item: OpenItem): Promise<void> {
    return this.documents.open(item);
  }
}
