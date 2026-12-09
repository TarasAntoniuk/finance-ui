import { Item } from '../../../core/api/models';
import {
  ItemStock,
  LotStock,
  filterItems,
  incomingQuantity,
  lotShortage,
  stockByItem,
  incrementQuantity,
  parsePrice,
  parseQuantity,
  quantitiesByItem,
  shortage,
} from './item-picker';

const LAPTOP: Item = {
  id: 1,
  code: 'LAPTOP-14',
  name: 'Laptop 14"',
  type: 'GOODS',
  unitCode: 'H87',
  vatCategory: 'S',
  vatRate: 21,
};
const MONITOR: Item = { ...LAPTOP, id: 2, code: 'MONITOR-27', name: 'Monitor 27"' };
const SETUP: Item = {
  id: 3,
  code: 'SETUP',
  name: 'Installation',
  type: 'SERVICE',
  unitCode: 'HUR',
  vatCategory: 'S',
  vatRate: 21,
};
const ITEMS = [LAPTOP, MONITOR, SETUP];
const STOCK: ReadonlyMap<number, ItemStock> = new Map([
  [1, { onHand: 10, free: 7, lots: [], incoming: [] }],
]);

describe('filterItems', () => {
  it('finds items by code or name, case ignored', () => {
    expect(filterItems(ITEMS, { text: 'monitor', inStockOnly: false }, null)).toEqual([MONITOR]);
    expect(filterItems(ITEMS, { text: 'setup', inStockOnly: false }, null)).toEqual([SETUP]);
  });

  it('keeps every item for blank text', () => {
    expect(filterItems(ITEMS, { text: '  ', inStockOnly: false }, null)).toEqual(ITEMS);
  });

  it('hides goods with nothing free but keeps services', () => {
    expect(filterItems(ITEMS, { text: '', inStockOnly: true }, STOCK)).toEqual([LAPTOP, SETUP]);
  });

  it('ignores the stock filter when stock is not known', () => {
    expect(filterItems(ITEMS, { text: '', inStockOnly: true }, null)).toEqual(ITEMS);
  });
});

describe('parseQuantity', () => {
  it('accepts positive numbers with up to four decimals, comma or dot', () => {
    expect(parseQuantity('2')).toBe(2);
    expect(parseQuantity('0.1')).toBe(0.1);
    expect(parseQuantity('1,2345')).toBe(1.2345);
  });

  it('rejects blank, zero, negative, too precise and non-numeric input', () => {
    for (const raw of ['', ' ', '0', '-1', '1.23456', 'abc', '1e3']) {
      expect(parseQuantity(raw)).toBeNull();
    }
  });
});

describe('parsePrice', () => {
  it('accepts zero and more, comma or dot', () => {
    expect(parsePrice('0')).toBe(0);
    expect(parsePrice('12,5')).toBe(12.5);
  });

  it('rejects blank, negative and non-numeric input', () => {
    expect(parsePrice('')).toBeNull();
    expect(parsePrice('-1')).toBeNull();
    expect(parsePrice('x')).toBeNull();
  });
});

describe('incrementQuantity', () => {
  it('starts at one and adds one', () => {
    expect(incrementQuantity(null)).toBe(1);
    expect(incrementQuantity(1.5)).toBe(2.5);
  });
});

describe('shortage', () => {
  it('counts what the invoice already holds', () => {
    expect(shortage(LAPTOP, 5, 3, STOCK)).toBe(1);
    expect(shortage(LAPTOP, 4, 3, STOCK)).toBe(0);
  });

  it('treats goods missing from the warehouse as none free', () => {
    expect(shortage(MONITOR, 2, 0, STOCK)).toBe(2);
  });

  it('is zero for services, unknown stock and nothing picked', () => {
    expect(shortage(SETUP, 100, 0, STOCK)).toBe(0);
    expect(shortage(LAPTOP, 100, 0, null)).toBe(0);
    expect(shortage(LAPTOP, 0, 3, STOCK)).toBe(0);
  });
});

describe('quantitiesByItem', () => {
  it('sums quantities per item and skips lines without one', () => {
    const result = quantitiesByItem([
      { itemId: 1, quantity: 2 },
      { itemId: 1, quantity: 0.5 },
      { itemId: null, quantity: 1 },
      { itemId: 2, quantity: null },
    ]);
    expect([...result]).toEqual([
      [1, 2.5],
      [2, 0],
    ]);
  });
});

describe('lotShortage', () => {
  const lot: LotStock = { id: 9, label: 'INV-1', receivedAt: null, quantity: 3, unitCost: 10 };

  it('is what is picked beyond the lot', () => {
    expect(lotShortage(lot, 5)).toBe(2);
    expect(lotShortage(lot, 3)).toBe(0);
    expect(lotShortage(lot, null)).toBe(0);
  });
});

describe('stockByItem', () => {
  it('merges lots into their items, oldest first, and drops lots of unknown items', () => {
    const result = stockByItem(
      [{ itemId: 1, onHand: 10, free: 7 }],
      [
        {
          itemId: 1,
          id: 12,
          label: 'INV-2',
          receivedAt: '2026-05-06T00:00:00',
          quantity: 4,
          unitCost: 1200,
        },
        {
          itemId: 1,
          id: 11,
          label: 'INV-1',
          receivedAt: '2026-05-04T00:00:00',
          quantity: 6,
          unitCost: 1000,
        },
        { itemId: 2, id: 13, label: 'INV-3', receivedAt: null, quantity: 1, unitCost: null },
      ],
    );

    expect([...result.keys()]).toEqual([1]);
    expect(result.get(1)?.free).toBe(7);
    expect(result.get(1)?.lots.map((lot) => lot.id)).toEqual([11, 12]);
  });

  it('adds orders on the way soonest first, also for items with nothing on hand', () => {
    const result = stockByItem(
      [{ itemId: 1, onHand: 10, free: 7 }],
      [],
      [
        { itemId: 1, orderId: 5, supplierName: 'Acme', deliveryDate: '2026-12-28', quantity: 2 },
        { itemId: 1, orderId: 4, supplierName: 'Acme', deliveryDate: '2026-12-20', quantity: 3 },
        {
          itemId: 2,
          orderId: 6,
          supplierName: 'Globex',
          deliveryDate: '2026-12-22',
          quantity: 1.5,
        },
      ],
    );

    expect(result.get(1)?.incoming.map((order) => order.orderId)).toEqual([4, 5]);
    expect(incomingQuantity(result.get(1) ?? null)).toBe(5);
    expect(result.get(2)).toEqual({
      onHand: 0,
      free: 0,
      lots: [],
      incoming: [{ orderId: 6, supplierName: 'Globex', deliveryDate: '2026-12-22', quantity: 1.5 }],
    });
    expect(incomingQuantity(null)).toBe(0);
  });
});
