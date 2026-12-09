import { FormArray } from '@angular/forms';
import {
  TransferLineForm,
  addTransferPicks,
  toTransferLineRequest,
  transferLineForm,
} from './transfer-lines';

function lines(...forms: TransferLineForm[]): FormArray<TransferLineForm> {
  return new FormArray(forms);
}

describe('transferLineForm', () => {
  it('starts blank and requires an item and a positive quantity', () => {
    const line = transferLineForm();

    expect(line.getRawValue()).toEqual({ itemId: null, lotId: null, quantity: null });
    expect(line.valid).toBe(false);
    line.setValue({ itemId: 1, lotId: null, quantity: 0 });
    expect(line.valid).toBe(false);
    line.setValue({ itemId: 1, lotId: null, quantity: 1.2345 });
    expect(line.valid).toBe(true);
  });

  it('takes a saved line with its lot', () => {
    expect(
      transferLineForm({ lineNumber: 1, itemId: 4, lotId: 12, quantity: 2 }).getRawValue(),
    ).toEqual({ itemId: 4, lotId: 12, quantity: 2 });
  });
});

describe('toTransferLineRequest', () => {
  it('leaves the lot out when the line takes the oldest lots', () => {
    expect(toTransferLineRequest({ itemId: 4, lotId: null, quantity: 2 })).toEqual({
      itemId: 4,
      lotId: undefined,
      quantity: 2,
    });
    expect(toTransferLineRequest({ itemId: 4, lotId: 12, quantity: 2 }).lotId).toBe(12);
  });
});

describe('addTransferPicks', () => {
  it('fills the blank line, joins the line of the same item and lot, and adds the rest', () => {
    const array = lines(
      transferLineForm(),
      transferLineForm({ itemId: 4, lotId: 12, quantity: 1 }),
    );

    const skipped = addTransferPicks(
      array,
      [
        { itemId: 5, lotId: null, quantity: 3, unitPriceNet: null },
        { itemId: 4, lotId: 12, quantity: 2, unitPriceNet: null },
        { itemId: 4, lotId: 11, quantity: 1, unitPriceNet: null },
      ],
      10,
    );

    expect(skipped).toBe(0);
    expect(array.dirty).toBe(true);
    expect(array.getRawValue()).toEqual([
      { itemId: 5, lotId: null, quantity: 3 },
      { itemId: 4, lotId: 12, quantity: 3 },
      { itemId: 4, lotId: 11, quantity: 1 },
    ]);
  });

  it('stops at the line limit, counts what did not fit and stays pristine when nothing fits', () => {
    const array = lines(transferLineForm({ itemId: 4, quantity: 1 }));

    expect(
      addTransferPicks(array, [{ itemId: 5, lotId: null, quantity: 1, unitPriceNet: null }], 1),
    ).toBe(1);
    expect(array.length).toBe(1);
    expect(array.dirty).toBe(false);
  });
});
