import { FormArray } from '@angular/forms';
import { Item } from '../../core/api/models';
import { InvoiceLineForm, invoiceLineForm } from './invoice-line-form';
import {
  ItemStock,
  addPicks,
  filterItems,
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
const STOCK: ReadonlyMap<number, ItemStock> = new Map([[1, { onHand: 10, free: 7 }]]);

function lines(...forms: InvoiceLineForm[]): FormArray<InvoiceLineForm> {
  return new FormArray(forms);
}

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

  it('is zero for services, unknown stock and no quantity', () => {
    expect(shortage(SETUP, 100, 0, STOCK)).toBe(0);
    expect(shortage(LAPTOP, 100, 0, null)).toBe(0);
    expect(shortage(LAPTOP, null, 0, STOCK)).toBe(0);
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

describe('addPicks', () => {
  it('fills the blank line first, then adds lines with the item defaults', () => {
    const array = lines(invoiceLineForm());

    const skipped = addPicks(
      array,
      [
        { itemId: 1, quantity: 2, unitPriceNet: 900 },
        { itemId: 3, quantity: 1.5, unitPriceNet: null },
      ],
      ITEMS,
      10,
    );

    expect(skipped).toBe(0);
    expect(array.dirty).toBe(true);
    expect(array.getRawValue()).toEqual([
      expect.objectContaining({ itemId: 1, quantity: 2, unitPriceNet: 900, unitCode: 'H87' }),
      expect.objectContaining({ itemId: 3, quantity: 1.5, unitPriceNet: null, unitCode: 'HUR' }),
    ]);
  });

  it('adds to the line of the same item and price', () => {
    const array = lines(
      invoiceLineForm({ itemId: 1, quantity: 1, unitPriceNet: 900, unitCode: 'H87' }),
    );

    addPicks(array, [{ itemId: 1, quantity: 2, unitPriceNet: 900 }], ITEMS, 10);

    expect(array.length).toBe(1);
    expect(array.at(0).getRawValue().quantity).toBe(3);
  });

  it('adds to the line of the same item when no price is picked', () => {
    const array = lines(invoiceLineForm({ itemId: 1, quantity: 1, unitPriceNet: 900 }));

    addPicks(array, [{ itemId: 1, quantity: 1, unitPriceNet: null }], ITEMS, 10);

    expect(array.at(0).getRawValue().quantity).toBe(2);
  });

  it('starts a new line for the same item at another price', () => {
    const array = lines(invoiceLineForm({ itemId: 1, quantity: 1, unitPriceNet: 900 }));

    addPicks(array, [{ itemId: 1, quantity: 1, unitPriceNet: 850 }], ITEMS, 10);

    expect(array.length).toBe(2);
    expect(array.at(1).getRawValue()).toEqual(
      expect.objectContaining({ itemId: 1, quantity: 1, unitPriceNet: 850 }),
    );
  });

  it('stops at the line limit and counts what did not fit', () => {
    const array = lines(invoiceLineForm({ itemId: 1, quantity: 1, unitPriceNet: 900 }));

    const skipped = addPicks(
      array,
      [
        { itemId: 2, quantity: 1, unitPriceNet: 300 },
        { itemId: 3, quantity: 1, unitPriceNet: 50 },
      ],
      ITEMS,
      2,
    );

    expect(skipped).toBe(1);
    expect(array.length).toBe(2);
  });

  it('leaves the lines pristine when nothing fits', () => {
    const array = lines(invoiceLineForm({ itemId: 1, quantity: 1, unitPriceNet: 900 }));

    expect(addPicks(array, [{ itemId: 2, quantity: 1, unitPriceNet: 1 }], ITEMS, 1)).toBe(1);
    expect(array.dirty).toBe(false);
  });
});
