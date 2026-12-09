import { FormArray } from '@angular/forms';
import { Item } from '../../core/api/models';
import {
  InvoiceLineForm,
  QUANTITY_DECIMALS,
  applyItemDefaults,
  invoiceLineForm,
} from './invoice-line-form';

/** What the warehouse holds of an item: on hand, and free of reservations. */
export interface ItemStock {
  readonly onHand: number;
  readonly free: number;
}

/** One item picked in the dialog, with the quantity to add and, optionally, its net unit price. */
export interface ItemPick {
  readonly itemId: number;
  readonly quantity: number;
  readonly unitPriceNet: number | null;
}

export interface PickFilter {
  readonly text: string;
  /** Hide goods with nothing free; services always stay. */
  readonly inStockOnly: boolean;
}

const QUANTITY_SCALE = 10 ** QUANTITY_DECIMALS;
const QUANTITY_PATTERN = new RegExp(`^\\d+([.,]\\d{1,${QUANTITY_DECIMALS}})?$`);

/** Items whose code or name contains the text, case ignored, optionally only goods that can be sold now. */
export function filterItems(
  items: readonly Item[],
  filter: PickFilter,
  stock: ReadonlyMap<number, ItemStock> | null,
): readonly Item[] {
  const text = filter.text.trim().toLocaleLowerCase();
  return items.filter(
    (item) =>
      matchesText(item, text) && (!filter.inStockOnly || !stock || hasFreeStock(item, stock)),
  );
}

function matchesText(item: Item, text: string): boolean {
  return (
    !text ||
    (item.code ?? '').toLocaleLowerCase().includes(text) ||
    (item.name ?? '').toLocaleLowerCase().includes(text)
  );
}

function hasFreeStock(item: Item, stock: ReadonlyMap<number, ItemStock>): boolean {
  if (item.type !== 'GOODS') {
    return true;
  }
  return (stock.get(item.id as number)?.free ?? 0) > 0;
}

/** A typed quantity is usable when it is positive with at most four decimals; anything else is no pick. */
export function parseQuantity(raw: string): number | null {
  const text = raw.trim();
  if (!QUANTITY_PATTERN.test(text)) {
    return null;
  }
  const value = Number(text.replace(',', '.'));
  return value > 0 ? value : null;
}

/** A typed price is usable when it is zero or more; blank leaves the price to be filled in the line. */
export function parsePrice(raw: string): number | null {
  const value = Number(raw.replace(',', '.'));
  return raw.trim() && Number.isFinite(value) && value >= 0 ? value : null;
}

/** Adds one to the quantity; a blank or invalid one starts at one. */
export function incrementQuantity(quantity: number | null): number {
  return roundQuantity((quantity ?? 0) + 1);
}

/**
 * How much more of an item the invoice would take than is free, counting the lines it already has.
 * Zero when it fits or when stock is not known.
 */
export function shortage(
  item: Item,
  quantity: number | null,
  alreadyInInvoice: number,
  stock: ReadonlyMap<number, ItemStock> | null,
): number {
  if (!stock || item.type !== 'GOODS' || quantity === null) {
    return 0;
  }
  const free = stock.get(item.id as number)?.free ?? 0;
  return Math.max(0, roundQuantity(alreadyInInvoice + quantity - free));
}

/** Quantity of each item over the invoice's lines. */
export function quantitiesByItem(
  lines: readonly { itemId: number | null; quantity: number | null }[],
): ReadonlyMap<number, number> {
  const quantities = new Map<number, number>();
  for (const line of lines) {
    if (line.itemId !== null) {
      quantities.set(
        line.itemId,
        roundQuantity((quantities.get(line.itemId) ?? 0) + (line.quantity ?? 0)),
      );
    }
  }
  return quantities;
}

/**
 * Puts the picks into the invoice. A pick joins the line of the same item and price, fills the first
 * blank line, or becomes a new line, until the line limit. Returns how many picks did not fit.
 */
export function addPicks(
  lines: FormArray<InvoiceLineForm>,
  picks: readonly ItemPick[],
  items: readonly Item[],
  maxLines: number,
): number {
  let skipped = 0;
  for (const pick of picks) {
    const target = sameItemLine(lines, pick) ?? blankLine(lines) ?? newLine(lines, maxLines);
    if (!target) {
      skipped++;
      continue;
    }
    fill(target, pick, items);
  }
  if (picks.length > skipped) {
    lines.markAsDirty();
  }
  return skipped;
}

function sameItemLine(lines: FormArray<InvoiceLineForm>, pick: ItemPick): InvoiceLineForm | null {
  return (
    lines.controls.find((line) => {
      const value = line.getRawValue();
      return (
        value.itemId === pick.itemId &&
        (pick.unitPriceNet === null || value.unitPriceNet === pick.unitPriceNet)
      );
    }) ?? null
  );
}

function blankLine(lines: FormArray<InvoiceLineForm>): InvoiceLineForm | null {
  return lines.controls.find((line) => line.getRawValue().itemId === null) ?? null;
}

function newLine(lines: FormArray<InvoiceLineForm>, maxLines: number): InvoiceLineForm | null {
  if (lines.length >= maxLines) {
    return null;
  }
  const line = invoiceLineForm();
  line.controls.quantity.setValue(null);
  lines.push(line);
  return line;
}

function fill(line: InvoiceLineForm, pick: ItemPick, items: readonly Item[]): void {
  const value = line.getRawValue();
  if (value.itemId === pick.itemId) {
    line.controls.quantity.setValue(roundQuantity((value.quantity ?? 0) + pick.quantity));
    return;
  }
  line.patchValue({
    itemId: pick.itemId,
    quantity: pick.quantity,
    unitPriceNet: pick.unitPriceNet ?? value.unitPriceNet,
  });
  applyItemDefaults(
    line,
    items.find((item) => item.id === pick.itemId),
  );
}

function roundQuantity(value: number): number {
  return Math.round(value * QUANTITY_SCALE) / QUANTITY_SCALE;
}
