import { Item } from '../../../core/api/models';
import { QUANTITY_DECIMALS } from '../../../shared/format/item-codes';

/** One lot of an item in the warehouse: what is left of it and at what unit cost. */
export interface LotStock {
  readonly id: number;
  readonly label: string;
  readonly receivedAt: string | null;
  readonly quantity: number;
  readonly unitCost: number | null;
}

/** Goods of a confirmed purchase order still to arrive in the warehouse. */
export interface IncomingStock {
  readonly orderId: number;
  readonly supplierName: string;
  readonly deliveryDate: string;
  readonly quantity: number;
}

/**
 * What the warehouse holds of an item: on hand, free of reservations, by lot (oldest first), and what
 * confirmed orders bring (soonest first).
 */
export interface ItemStock {
  readonly onHand: number;
  readonly free: number;
  readonly lots: readonly LotStock[];
  readonly incoming: readonly IncomingStock[];
}

/**
 * One item picked in the dialog, with the quantity to add and, optionally, its net unit price. A lot is
 * named only when the dialog lets the user pick lots; null leaves the choice to FIFO.
 */
export interface ItemPick {
  readonly itemId: number;
  readonly lotId: number | null;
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
 * How much more of an item the document would take than is free, counting the lines it already has.
 * Zero when it fits, when nothing is picked or when stock is not known.
 */
export function shortage(
  item: Item,
  picked: number,
  alreadyInDocument: number,
  stock: ReadonlyMap<number, ItemStock> | null,
): number {
  if (!stock || item.type !== 'GOODS' || picked === 0) {
    return 0;
  }
  const free = stock.get(item.id as number)?.free ?? 0;
  return Math.max(0, roundQuantity(alreadyInDocument + picked - free));
}

/** How much more is picked from a lot than it holds. */
export function lotShortage(lot: LotStock, quantity: number | null): number {
  return quantity === null ? 0 : Math.max(0, roundQuantity(quantity - lot.quantity));
}

/**
 * Stock lines, lot balances and incoming orders of one warehouse, merged per item; lots oldest first,
 * orders soonest first. An item only on its way still gets an entry, with nothing on hand.
 */
export function stockByItem(
  availability: readonly {
    readonly itemId: number;
    readonly onHand: number;
    readonly free: number;
  }[],
  lots: readonly (LotStock & { readonly itemId: number })[],
  incoming: readonly (IncomingStock & { readonly itemId: number })[] = [],
): ReadonlyMap<number, ItemStock> {
  const byItem = new Map<number, ItemStock>();
  for (const line of availability) {
    byItem.set(line.itemId, { onHand: line.onHand, free: line.free, lots: [], incoming: [] });
  }
  const ordered = [...lots].sort((a, b) => (a.receivedAt ?? '').localeCompare(b.receivedAt ?? ''));
  for (const { itemId, ...lot } of ordered) {
    const stock = byItem.get(itemId);
    if (stock) {
      byItem.set(itemId, { ...stock, lots: [...stock.lots, lot] });
    }
  }
  const soonest = [...incoming].sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  for (const { itemId, ...order } of soonest) {
    const stock = byItem.get(itemId) ?? { onHand: 0, free: 0, lots: [], incoming: [] };
    byItem.set(itemId, { ...stock, incoming: [...stock.incoming, order] });
  }
  return byItem;
}

/** Everything confirmed orders still bring of an item. */
export function incomingQuantity(stock: ItemStock | null): number {
  return roundQuantity((stock?.incoming ?? []).reduce((sum, order) => sum + order.quantity, 0));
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

export function roundQuantity(value: number): number {
  return Math.round(value * QUANTITY_SCALE) / QUANTITY_SCALE;
}
