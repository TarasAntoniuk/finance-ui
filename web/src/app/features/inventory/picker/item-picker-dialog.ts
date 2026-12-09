import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Observable, catchError, finalize, forkJoin, map, of } from 'rxjs';
import { Item } from '../../../core/api/models';
import { ActionRunner } from '../../../core/errors/action-runner';
import { TranslatePipe, translatePlural } from '../../../core/i18n/translate';
import { formatDate } from '../../../shared/format/date-time';
import { formatQuantity } from '../../../shared/format/item-codes';
import { formatUnitPrice } from '../../../shared/format/money';
import { todayIso } from '../../reports/period';
import { PurchaseOrdersApi } from '../../purchase-orders/purchase-orders.api';
import { StockApi, StockBalanceLine, StockQuery } from '../stock.api';
import {
  IncomingStock,
  ItemPick,
  ItemStock,
  LotStock,
  filterItems,
  incrementQuantity,
  lotShortage,
  parsePrice,
  parseQuantity,
  roundQuantity,
  shortage,
  incomingQuantity,
  stockByItem,
} from './item-picker';

/** How the dialog treats lots: list them under their item, or also take quantities per lot. */
export type LotMode = 'show' | 'pick';

export interface ItemPickerData {
  readonly items: readonly Item[];
  /** Quantity of each item the document already holds, so the shortage counts it. */
  readonly inDocument: ReadonlyMap<number, number>;
  /** Shows free stock and lots of this warehouse; null hides the stock columns. */
  readonly stockOf: { readonly organizationId: number | null; readonly warehouseId: number } | null;
  readonly lots: LotMode;
  /** Asks for a net unit price per item; documents without prices leave it out. */
  readonly withPrice: boolean;
}

/** Closes with the picks, or nothing. */
export type ItemPickerResult = readonly ItemPick[] | undefined;

interface Entry {
  readonly itemId: number;
  readonly lotId: number | null;
  readonly quantity: number | null;
  readonly quantityText: string;
  readonly unitPriceNet: number | null;
  readonly priceText: string;
}

/** Lots are listed with what is left of each in this warehouse. */
const LOT_GROUPING: StockQuery['groupBy'] = ['WAREHOUSE', 'ITEM', 'LOT'];

/**
 * Picks several items at once: search the catalog, see what the warehouse has free and in which lots,
 * type a quantity per item or per lot, and add them all to the document.
 */
@Component({
  selector: 'app-item-picker-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSlideToggleModule,
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ 'picker.title' | translate }}</h2>
    <mat-dialog-content class="picker">
      <div class="picker__filters">
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="picker__search">
          <mat-label>{{ 'picker.search' | translate }}</mat-label>
          <mat-icon matPrefix>search</mat-icon>
          <input
            matInput
            autocomplete="off"
            [value]="text()"
            (input)="text.set(inputValue($event))"
          />
        </mat-form-field>
        @if (showsStock) {
          <mat-slide-toggle [checked]="inStockOnly()" (change)="inStockOnly.set($event.checked)">
            {{ 'picker.inStockOnly' | translate }}
          </mat-slide-toggle>
        }
      </div>
      @if (loadingStock()) {
        <mat-progress-bar mode="indeterminate" />
      }
      @if (picksLots) {
        <p class="picker__hint">{{ 'picker.lotHint' | translate }}</p>
      }

      <table class="picker__table">
        <thead>
          <tr>
            <th>{{ 'picker.item' | translate }}</th>
            @if (showsStock) {
              <th class="number">{{ 'picker.free' | translate }}</th>
            }
            <th class="number">{{ 'picker.quantity' | translate }}</th>
            @if (data.withPrice) {
              <th class="number">{{ 'picker.price' | translate }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (item of visibleItems(); track item.id) {
            <tr class="picker__row" [class.picker__row--picked]="isPicked(item, null)">
              <td>
                <div class="picker__item">
                  @if (hasDetails(item)) {
                    <button
                      mat-icon-button
                      type="button"
                      class="picker__expand"
                      [attr.aria-expanded]="isExpanded(item)"
                      [attr.aria-label]="'picker.lotsOf' | translate: { item: item.name ?? '' }"
                      (click)="toggle(item)"
                    >
                      <mat-icon>{{ isExpanded(item) ? 'expand_less' : 'expand_more' }}</mat-icon>
                    </button>
                  }
                  <div>
                    <div class="picker__name">{{ item.name }}</div>
                    <div class="picker__meta">
                      {{ item.code }} · {{ item.unitCode }}
                      @if (lotsOf(item).length > 0) {
                        · {{ lotCount(item) }}
                      }
                      @if (incomingOf(item).length > 0) {
                        · {{ orderCount(item) }}
                      }
                      @if (inDocument(item); as already) {
                        · {{ 'picker.inDocument' | translate: { quantity: already } }}
                      }
                    </div>
                  </div>
                </div>
              </td>
              @if (showsStock) {
                <td class="number">
                  @if (item.type === 'GOODS') {
                    <span [class.picker__none]="free(item) <= 0">{{ quantity(free(item)) }}</span>
                    @if (stockOf(item); as stock) {
                      @if (stock.onHand !== stock.free) {
                        <div class="picker__meta">
                          {{ 'picker.onHand' | translate: { quantity: quantity(stock.onHand) } }}
                        </div>
                      }
                      @if (stock.incoming.length > 0) {
                        <div class="picker__incoming">
                          {{
                            'picker.incoming'
                              | translate
                                : {
                                    quantity: quantity(incomingTotal(item)),
                                    date: date(stock.incoming[0].deliveryDate),
                                  }
                          }}
                        </div>
                      }
                    }
                  } @else {
                    <span class="picker__meta">{{ 'picker.service' | translate }}</span>
                  }
                </td>
              }
              <td class="number">
                <div class="picker__quantity">
                  <input
                    class="picker__input"
                    inputmode="decimal"
                    autocomplete="off"
                    [attr.aria-label]="'picker.quantityOf' | translate: { item: item.name ?? '' }"
                    [value]="entry(item, null)?.quantityText ?? ''"
                    (input)="setQuantity(item, null, inputValue($event))"
                  />
                  <button
                    mat-icon-button
                    type="button"
                    [attr.aria-label]="'picker.addOne' | translate: { item: item.name ?? '' }"
                    (click)="addOne(item, null)"
                  >
                    <mat-icon>add</mat-icon>
                  </button>
                </div>
                @if (shortageOf(item); as missing) {
                  <div class="picker__warning">
                    {{ 'picker.short' | translate: { quantity: missing } }}
                  </div>
                }
              </td>
              @if (data.withPrice) {
                <td class="number">
                  <input
                    class="picker__input"
                    inputmode="decimal"
                    autocomplete="off"
                    [attr.aria-label]="'picker.priceOf' | translate: { item: item.name ?? '' }"
                    [value]="entry(item, null)?.priceText ?? ''"
                    (input)="setPrice(item, inputValue($event))"
                  />
                </td>
              }
            </tr>
            @if (isExpanded(item)) {
              @for (lot of lotsOf(item); track lot.id) {
                <tr class="picker__lot" [class.picker__row--picked]="isPicked(item, lot.id)">
                  <td>
                    <div class="picker__lot-label">{{ lot.label }}</div>
                    <div class="picker__meta">
                      {{ date(lot.receivedAt) }}
                      @if (lot.unitCost !== null) {
                        · {{ 'picker.unitCost' | translate: { cost: unitCost(lot.unitCost) } }}
                      }
                    </div>
                  </td>
                  @if (showsStock) {
                    <td class="number">{{ quantity(lot.quantity) }}</td>
                  }
                  <td class="number">
                    @if (picksLots) {
                      <div class="picker__quantity">
                        <input
                          class="picker__input"
                          inputmode="decimal"
                          autocomplete="off"
                          [attr.aria-label]="'picker.quantityOfLot' | translate: { lot: lot.label }"
                          [value]="entry(item, lot.id)?.quantityText ?? ''"
                          (input)="setQuantity(item, lot.id, inputValue($event))"
                        />
                        <button
                          mat-icon-button
                          type="button"
                          [attr.aria-label]="'picker.addOneOfLot' | translate: { lot: lot.label }"
                          (click)="addOne(item, lot.id)"
                        >
                          <mat-icon>add</mat-icon>
                        </button>
                      </div>
                      @if (lotShortageOf(item, lot); as missing) {
                        <div class="picker__warning">
                          {{ 'picker.short' | translate: { quantity: missing } }}
                        </div>
                      }
                    }
                  </td>
                  @if (data.withPrice) {
                    <td></td>
                  }
                </tr>
              }
              @for (order of incomingOf(item); track $index) {
                <tr class="picker__order">
                  <td>
                    <div class="picker__lot-label">
                      {{ 'picker.order' | translate: { id: order.orderId } }} ·
                      {{ order.supplierName }}
                    </div>
                    <div class="picker__meta">
                      {{ 'picker.expected' | translate: { date: date(order.deliveryDate) } }}
                    </div>
                  </td>
                  @if (showsStock) {
                    <td class="number picker__incoming">+{{ quantity(order.quantity) }}</td>
                  }
                  <td></td>
                  @if (data.withPrice) {
                    <td></td>
                  }
                </tr>
              }
            }
          } @empty {
            <tr>
              <td class="picker__empty" [attr.colspan]="columnCount">
                {{ 'picker.nothingFound' | translate }}
              </td>
            </tr>
          }
        </tbody>
      </table>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <span class="picker__count">{{ pickedLabel() }}</span>
      <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | translate }}</button>
      <button mat-flat-button type="button" [disabled]="picks().length === 0" (click)="confirm()">
        {{ 'picker.add' | translate }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .picker__filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
      margin-bottom: 8px;
    }
    .picker__search {
      flex: 1 1 240px;
    }
    .picker__hint {
      margin: 0 0 8px;
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .picker__table {
      width: 100%;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    th {
      position: sticky;
      top: 0;
      z-index: 1;
      background: var(--mat-sys-surface-container-high);
      font: var(--mat-sys-label-medium);
      text-align: left;
      padding: 8px;
    }
    td {
      padding: 4px 8px;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      vertical-align: middle;
    }
    .number {
      text-align: right;
    }
    .picker__row--picked {
      background: var(--mat-sys-secondary-container);
    }
    .picker__item {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .picker__name {
      font: var(--mat-sys-body-medium);
    }
    .picker__incoming {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-primary);
    }
    .picker__lot td:first-child,
    .picker__order td:first-child {
      padding-left: 48px;
    }
    .picker__lot-label {
      font: var(--mat-sys-body-small);
    }
    .picker__meta {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .picker__none {
      color: var(--mat-sys-on-surface-variant);
    }
    .picker__quantity {
      display: flex;
      align-items: center;
      justify-content: flex-end;
    }
    .picker__input {
      width: 7ch;
      padding: 6px 8px;
      border: 1px solid var(--mat-sys-outline);
      border-radius: 4px;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: right;
    }
    .picker__warning {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-error);
    }
    .picker__empty {
      padding: 24px 8px;
      text-align: center;
      color: var(--mat-sys-on-surface-variant);
    }
    .picker__count {
      margin-right: auto;
      font: var(--mat-sys-body-medium);
    }
  `,
})
export class ItemPickerDialog {
  protected readonly data = inject<ItemPickerData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<ItemPickerDialog, ItemPickerResult>>(MatDialogRef);
  private readonly actions = inject(ActionRunner);
  private readonly stockApi = inject(StockApi);
  private readonly ordersApi = inject(PurchaseOrdersApi);

  protected readonly showsStock = this.data.stockOf !== null;
  protected readonly picksLots = this.showsStock && this.data.lots === 'pick';
  protected readonly columnCount = 2 + (this.showsStock ? 1 : 0) + (this.data.withPrice ? 1 : 0);
  protected readonly text = signal('');
  protected readonly inStockOnly = signal(false);
  private readonly expanded = signal<ReadonlySet<number>>(new Set());
  private readonly entries = signal<ReadonlyMap<string, Entry>>(new Map());

  protected readonly loadingStock = signal(this.showsStock);
  private readonly stock = toSignal(this.loadStock(), { initialValue: null });

  protected readonly visibleItems = computed(() =>
    filterItems(
      this.data.items,
      { text: this.text(), inStockOnly: this.inStockOnly() },
      this.stock(),
    ),
  );

  protected readonly picks = computed<readonly ItemPick[]>(() =>
    [...this.entries().values()]
      .filter((entry) => entry.quantity !== null)
      .map((entry) => ({
        itemId: entry.itemId,
        lotId: entry.lotId,
        quantity: entry.quantity as number,
        unitPriceNet: entry.unitPriceNet,
      })),
  );

  protected readonly pickedLabel = computed(() => {
    const count = this.picks().length;
    return count === 0 ? '' : translatePlural('picker.picked', count);
  });

  protected entry(item: Item, lotId: number | null): Entry | undefined {
    return this.entries().get(entryKey(item.id as number, lotId));
  }

  protected isPicked(item: Item, lotId: number | null): boolean {
    return (this.entry(item, lotId)?.quantity ?? null) !== null;
  }

  protected stockOf(item: Item): ItemStock | null {
    return this.stock()?.get(item.id as number) ?? null;
  }

  protected lotsOf(item: Item): readonly LotStock[] {
    return this.stockOf(item)?.lots ?? [];
  }

  protected lotCount(item: Item): string {
    return translatePlural('picker.lots', this.lotsOf(item).length);
  }

  protected incomingOf(item: Item): readonly IncomingStock[] {
    return this.stockOf(item)?.incoming ?? [];
  }

  protected incomingTotal(item: Item): number {
    return incomingQuantity(this.stockOf(item));
  }

  protected orderCount(item: Item): string {
    return translatePlural('picker.orders', this.incomingOf(item).length);
  }

  protected hasDetails(item: Item): boolean {
    return this.lotsOf(item).length > 0 || this.incomingOf(item).length > 0;
  }

  protected isExpanded(item: Item): boolean {
    return this.expanded().has(item.id as number);
  }

  protected toggle(item: Item): void {
    const next = new Set(this.expanded());
    const id = item.id as number;
    if (!next.delete(id)) {
      next.add(id);
    }
    this.expanded.set(next);
  }

  protected free(item: Item): number {
    return this.stockOf(item)?.free ?? 0;
  }

  protected quantity(value: number): string {
    return formatQuantity(value);
  }

  protected unitCost(value: number): string {
    return formatUnitPrice(value);
  }

  protected date(value: string | null): string {
    return formatDate(value ?? undefined);
  }

  protected inDocument(item: Item): string | null {
    const quantity = this.data.inDocument.get(item.id as number);
    return quantity ? formatQuantity(quantity) : null;
  }

  protected shortageOf(item: Item): string | null {
    const missing = shortage(
      item,
      this.pickedOf(item),
      this.data.inDocument.get(item.id as number) ?? 0,
      this.stock(),
    );
    return missing > 0 ? formatQuantity(missing) : null;
  }

  protected lotShortageOf(item: Item, lot: LotStock): string | null {
    const missing = lotShortage(lot, this.entry(item, lot.id)?.quantity ?? null);
    return missing > 0 ? formatQuantity(missing) : null;
  }

  protected setQuantity(item: Item, lotId: number | null, text: string): void {
    this.update(item, lotId, { quantityText: text, quantity: parseQuantity(text) });
  }

  protected addOne(item: Item, lotId: number | null): void {
    const quantity = incrementQuantity(this.entry(item, lotId)?.quantity ?? null);
    this.update(item, lotId, { quantity, quantityText: String(quantity) });
  }

  protected setPrice(item: Item, text: string): void {
    this.update(item, null, { priceText: text, unitPriceNet: parsePrice(text) });
  }

  protected confirm(): void {
    this.dialogRef.close(this.picks());
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** Everything picked of an item, with and without a lot. */
  private pickedOf(item: Item): number {
    return roundQuantity(
      this.picks()
        .filter((pick) => pick.itemId === item.id)
        .reduce((total, pick) => total + pick.quantity, 0),
    );
  }

  private update(item: Item, lotId: number | null, change: Partial<Entry>): void {
    const itemId = item.id as number;
    const key = entryKey(itemId, lotId);
    const next = new Map(this.entries());
    const current: Entry = next.get(key) ?? {
      itemId,
      lotId,
      quantity: null,
      quantityText: '',
      unitPriceNet: null,
      priceText: '',
    };
    next.set(key, { ...current, ...change });
    this.entries.set(next);
  }

  private loadStock(): Observable<ReadonlyMap<number, ItemStock> | null> {
    const target = this.data.stockOf;
    if (!target) {
      return of(null);
    }
    const query: StockQuery = {
      organizationId: target.organizationId,
      warehouseId: target.warehouseId,
      itemId: null,
      lotId: null,
      supplierId: null,
      groupBy: LOT_GROUPING,
    };
    return forkJoin({
      availability: this.stockApi.availability(query),
      // Lots only add detail; without them the picker still works.
      balances: this.stockApi
        .balances(todayIso(), query)
        .pipe(catchError(() => of({ lines: [] as StockBalanceLine[] }))),
      // Orders on the way only add detail too.
      incoming: this.ordersApi
        .incoming({ organizationId: target.organizationId, warehouseId: target.warehouseId })
        .pipe(catchError(() => of([]))),
    }).pipe(
      map(({ availability, balances, incoming }) =>
        stockByItem(
          availability
            .filter(
              (line) => line.item?.id !== undefined && line.warehouse?.id === target.warehouseId,
            )
            .map((line) => ({
              itemId: line.item?.id as number,
              onHand: line.onHand ?? 0,
              free: line.free ?? 0,
            })),
          (balances.lines ?? [])
            .filter((line) => line.item?.id !== undefined && line.lot?.id !== undefined)
            .map((line) => ({
              itemId: line.item?.id as number,
              id: line.lot?.id as number,
              label: line.lot?.label ?? '',
              receivedAt: line.lot?.receivedAt ?? null,
              quantity: line.quantity ?? 0,
              unitCost: line.unitCost ?? null,
            })),
          incoming
            .filter((line) => line.itemId !== undefined && line.orderId !== undefined)
            .map((line) => ({
              itemId: line.itemId as number,
              orderId: line.orderId as number,
              supplierName: line.supplierName ?? '',
              deliveryDate: line.deliveryDate ?? '',
              quantity: line.remainingQuantity ?? 0,
            })),
        ),
      ),
      catchError((error: unknown) => {
        this.actions.report(error);
        return of(null);
      }),
      finalize(() => this.loadingStock.set(false)),
    );
  }
}

function entryKey(itemId: number, lotId: number | null): string {
  return lotId === null ? String(itemId) : `${itemId}:${lotId}`;
}
