import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { catchError, map, of } from 'rxjs';
import { Item } from '../../core/api/models';
import { ActionRunner } from '../../core/errors/action-runner';
import { TranslatePipe, translatePlural } from '../../core/i18n/translate';
import { formatQuantity } from '../../shared/format/item-codes';
import { StockApi } from '../inventory/stock.api';
import {
  ItemPick,
  ItemStock,
  filterItems,
  incrementQuantity,
  parsePrice,
  parseQuantity,
  shortage,
} from './item-picker';

export interface ItemPickerData {
  readonly items: readonly Item[];
  /** Quantity of each item the invoice already holds, so the shortage counts it. */
  readonly inInvoice: ReadonlyMap<number, number>;
  /** Shows free stock of this warehouse; null hides the stock columns. */
  readonly stockOf: { readonly organizationId: number | null; readonly warehouseId: number } | null;
}

/** Closes with the picks, or nothing. */
export type ItemPickerResult = readonly ItemPick[] | undefined;

interface Entry {
  readonly quantity: number | null;
  readonly quantityText: string;
  readonly unitPriceNet: number | null;
  readonly priceText: string;
}

const NO_ENTRY: Entry = { quantity: null, quantityText: '', unitPriceNet: null, priceText: '' };

/**
 * Picks several items at once: search the catalog, see what the warehouse has free, type a quantity
 * and a price per item, and add them all to the invoice.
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
    <h2 mat-dialog-title>{{ 'invoices.picker.title' | translate }}</h2>
    <mat-dialog-content class="picker">
      <div class="picker__filters">
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="picker__search">
          <mat-label>{{ 'invoices.picker.search' | translate }}</mat-label>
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
            {{ 'invoices.picker.inStockOnly' | translate }}
          </mat-slide-toggle>
        }
      </div>
      @if (loadingStock()) {
        <mat-progress-bar mode="indeterminate" />
      }

      <table class="picker__table">
        <thead>
          <tr>
            <th>{{ 'invoices.item' | translate }}</th>
            @if (showsStock) {
              <th class="number">{{ 'invoices.picker.free' | translate }}</th>
            }
            <th class="number">{{ 'invoices.quantity' | translate }}</th>
            <th class="number">{{ 'invoices.netUnitPrice' | translate }}</th>
          </tr>
        </thead>
        <tbody>
          @for (item of visibleItems(); track item.id) {
            <tr [class.picker__row--picked]="isPicked(item)">
              <td>
                <div class="picker__name">{{ item.name }}</div>
                <div class="picker__meta">
                  {{ item.code }} · {{ item.unitCode }}
                  @if (inInvoice(item); as already) {
                    · {{ 'invoices.picker.inInvoice' | translate: { quantity: already } }}
                  }
                </div>
              </td>
              @if (showsStock) {
                <td class="number">
                  @if (item.type === 'GOODS') {
                    <span [class.picker__none]="free(item) <= 0">{{ quantity(free(item)) }}</span>
                    @if (stockOf(item); as stock) {
                      @if (stock.onHand !== stock.free) {
                        <div class="picker__meta">
                          {{
                            'invoices.picker.onHand'
                              | translate: { quantity: quantity(stock.onHand) }
                          }}
                        </div>
                      }
                    }
                  } @else {
                    <span class="picker__meta">{{ 'invoices.picker.service' | translate }}</span>
                  }
                </td>
              }
              <td class="number">
                <div class="picker__quantity">
                  <input
                    class="picker__input"
                    inputmode="decimal"
                    autocomplete="off"
                    [attr.aria-label]="
                      'invoices.picker.quantityOf' | translate: { item: item.name ?? '' }
                    "
                    [value]="entry(item).quantityText"
                    (input)="setQuantity(item, inputValue($event))"
                  />
                  <button
                    mat-icon-button
                    type="button"
                    [attr.aria-label]="
                      'invoices.picker.addOne' | translate: { item: item.name ?? '' }
                    "
                    (click)="addOne(item)"
                  >
                    <mat-icon>add</mat-icon>
                  </button>
                </div>
                @if (shortageOf(item); as missing) {
                  <div class="picker__warning">
                    {{ 'invoices.picker.short' | translate: { quantity: missing } }}
                  </div>
                }
              </td>
              <td class="number">
                <input
                  class="picker__input"
                  inputmode="decimal"
                  autocomplete="off"
                  [attr.aria-label]="
                    'invoices.picker.priceOf' | translate: { item: item.name ?? '' }
                  "
                  [value]="entry(item).priceText"
                  (input)="setPrice(item, inputValue($event))"
                />
              </td>
            </tr>
          } @empty {
            <tr>
              <td class="picker__empty" [attr.colspan]="showsStock ? 4 : 3">
                {{ 'invoices.picker.nothingFound' | translate }}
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
        {{ 'invoices.picker.add' | translate }}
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
    .picker__name {
      font: var(--mat-sys-body-medium);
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
  private readonly data = inject<ItemPickerData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<ItemPickerDialog, ItemPickerResult>>(MatDialogRef);
  private readonly actions = inject(ActionRunner);
  private readonly stockApi = inject(StockApi);

  protected readonly showsStock = this.data.stockOf !== null;
  protected readonly text = signal('');
  protected readonly inStockOnly = signal(false);
  private readonly entries = signal<ReadonlyMap<number, Entry>>(new Map());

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
    [...this.entries()]
      .filter(([, entry]) => entry.quantity !== null)
      .map(([itemId, entry]) => ({
        itemId,
        quantity: entry.quantity as number,
        unitPriceNet: entry.unitPriceNet,
      })),
  );

  protected readonly pickedLabel = computed(() => {
    const count = this.picks().length;
    return count === 0 ? '' : translatePlural('invoices.picker.picked', count);
  });

  protected entry(item: Item): Entry {
    return this.entries().get(item.id as number) ?? NO_ENTRY;
  }

  protected isPicked(item: Item): boolean {
    return this.entry(item).quantity !== null;
  }

  protected stockOf(item: Item): ItemStock | null {
    return this.stock()?.get(item.id as number) ?? null;
  }

  protected free(item: Item): number {
    return this.stockOf(item)?.free ?? 0;
  }

  protected quantity(value: number): string {
    return formatQuantity(value);
  }

  protected inInvoice(item: Item): string | null {
    const quantity = this.data.inInvoice.get(item.id as number);
    return quantity ? formatQuantity(quantity) : null;
  }

  protected shortageOf(item: Item): string | null {
    const missing = shortage(
      item,
      this.entry(item).quantity,
      this.data.inInvoice.get(item.id as number) ?? 0,
      this.stock(),
    );
    return missing > 0 ? formatQuantity(missing) : null;
  }

  protected setQuantity(item: Item, text: string): void {
    this.update(item, { quantityText: text, quantity: parseQuantity(text) });
  }

  protected addOne(item: Item): void {
    const quantity = incrementQuantity(this.entry(item).quantity);
    this.update(item, { quantity, quantityText: String(quantity) });
  }

  protected setPrice(item: Item, text: string): void {
    this.update(item, { priceText: text, unitPriceNet: parsePrice(text) });
  }

  protected confirm(): void {
    this.dialogRef.close(this.picks());
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  private update(item: Item, change: Partial<Entry>): void {
    const id = item.id as number;
    const next = new Map(this.entries());
    next.set(id, { ...(next.get(id) ?? NO_ENTRY), ...change });
    this.entries.set(next);
  }

  private loadStock() {
    const target = this.data.stockOf;
    if (!target) {
      return of(null);
    }
    return this.stockApi
      .availability({
        organizationId: target.organizationId,
        warehouseId: target.warehouseId,
        itemId: null,
        lotId: null,
        supplierId: null,
        groupBy: [],
      })
      .pipe(
        map((lines) => {
          const byItem = new Map<number, ItemStock>();
          for (const line of lines) {
            if (line.item?.id !== undefined && line.warehouse?.id === target.warehouseId) {
              byItem.set(line.item.id, { onHand: line.onHand ?? 0, free: line.free ?? 0 });
            }
          }
          this.loadingStock.set(false);
          return byItem as ReadonlyMap<number, ItemStock>;
        }),
        catchError((error: unknown) => {
          this.loadingStock.set(false);
          this.actions.report(error);
          return of(null);
        }),
      );
  }
}
