import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, finalize, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { TranslatePipe, TranslationKey, translate } from '../../core/i18n/translate';
import { formatQuantity } from '../../shared/format/item-codes';
import { Column } from '../../shared/ui/data-list/column';
import { DataList } from '../../shared/ui/data-list/data-list';
import { PageHeader } from '../../shared/ui/page-header/page-header';
import { dimensionColumns } from './stock-columns';
import { StockFilters } from './stock-filters';
import { canAsk, initialStockQuery } from './stock-query';
import { StockApi, StockAvailabilityLine } from './stock.api';

const NO_LINES: readonly StockAvailabilityLine[] = [];

type Amount = 'onHand' | 'reserved' | 'free';

const AMOUNTS: readonly { amount: Amount; label: TranslationKey }[] = [
  { amount: 'onHand', label: 'inventory.onHand' },
  { amount: 'reserved', label: 'inventory.reserved' },
  { amount: 'free', label: 'inventory.free' },
];

/** Free is what new documents may still reserve or issue, so it leads on a phone card. */
const COLUMNS: readonly Column<StockAvailabilityLine>[] = [
  ...dimensionColumns<StockAvailabilityLine>(['WAREHOUSE', 'ITEM']),
  ...AMOUNTS.map(({ amount, label }): Column<StockAvailabilityLine> => ({
    key: amount,
    header: translate(label),
    value: (line) => formatQuantity(line[amount], line.item?.unitCode),
    align: 'end',
    nowrap: true,
    role: amount === 'free' ? 'trailing' : undefined,
  })),
];

/** Goods in each warehouse right now: on hand, held by draft sales invoices, and free. */
@Component({
  selector: 'app-stock-on-hand-page',
  imports: [DataList, PageHeader, StockFilters, TranslatePipe],
  template: `
    <app-page-header [title]="'nav.stockOnHand' | translate" />

    <app-stock-filters [(query)]="query" [groupable]="false" [bySupplier]="false" />

    <app-data-list
      [items]="lines()"
      [columns]="columns"
      [loading]="loading()"
      [emptyMessage]="
        (ready() ? 'inventory.noStockOnHand' : 'inventory.chooseOrganization') | translate
      "
    />
  `,
})
export class StockOnHandPage {
  private readonly api = inject(StockApi);
  private readonly actions = inject(ActionRunner);
  private readonly isAdmin = inject(AuthService).isAdmin;

  protected readonly columns = COLUMNS;
  protected readonly query = signal(initialStockQuery());
  protected readonly loading = signal(false);
  protected readonly ready = computed(() => canAsk(this.query(), this.isAdmin()));

  protected readonly lines = toSignal(
    toObservable(this.query).pipe(
      switchMap((query) => {
        if (!canAsk(query, this.isAdmin())) {
          return of(NO_LINES);
        }
        this.loading.set(true);
        return this.api.availability(query).pipe(
          catchError((error: unknown) => {
            this.actions.report(error);
            return of(NO_LINES);
          }),
          finalize(() => this.loading.set(false)),
        );
      }),
    ),
    { initialValue: NO_LINES },
  );
}
