import { FormArray } from '@angular/forms';
import { Item } from '../../core/api/models';
import { InvoiceLineForm, invoiceLineForm } from './invoice-line-form';
import { addPicks } from './invoice-picks';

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

function lines(...forms: InvoiceLineForm[]): FormArray<InvoiceLineForm> {
  return new FormArray(forms);
}

describe('addPicks', () => {
  it('fills the blank line first, then adds lines with the item defaults', () => {
    const array = lines(invoiceLineForm());

    const skipped = addPicks(
      array,
      [
        { itemId: 1, lotId: null, quantity: 2, unitPriceNet: 900 },
        { itemId: 3, lotId: null, quantity: 1.5, unitPriceNet: null },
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

    addPicks(array, [{ itemId: 1, lotId: null, quantity: 2, unitPriceNet: 900 }], ITEMS, 10);

    expect(array.length).toBe(1);
    expect(array.at(0).getRawValue().quantity).toBe(3);
  });

  it('adds to the line of the same item when no price is picked', () => {
    const array = lines(invoiceLineForm({ itemId: 1, quantity: 1, unitPriceNet: 900 }));

    addPicks(array, [{ itemId: 1, lotId: null, quantity: 1, unitPriceNet: null }], ITEMS, 10);

    expect(array.at(0).getRawValue().quantity).toBe(2);
  });

  it('starts a new line for the same item at another price', () => {
    const array = lines(invoiceLineForm({ itemId: 1, quantity: 1, unitPriceNet: 900 }));

    addPicks(array, [{ itemId: 1, lotId: null, quantity: 1, unitPriceNet: 850 }], ITEMS, 10);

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
        { itemId: 2, lotId: null, quantity: 1, unitPriceNet: 300 },
        { itemId: 3, lotId: null, quantity: 1, unitPriceNet: 50 },
      ],
      ITEMS,
      2,
    );

    expect(skipped).toBe(1);
    expect(array.length).toBe(2);
  });

  it('leaves the lines pristine when nothing fits', () => {
    const array = lines(invoiceLineForm({ itemId: 1, quantity: 1, unitPriceNet: 900 }));

    expect(
      addPicks(array, [{ itemId: 2, lotId: null, quantity: 1, unitPriceNet: 1 }], ITEMS, 1),
    ).toBe(1);
    expect(array.dirty).toBe(false);
  });
});
