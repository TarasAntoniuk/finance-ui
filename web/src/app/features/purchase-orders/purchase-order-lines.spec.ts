import {
  fillSchedule,
  hasOwnSchedule,
  orderLineForm,
  remainingLines,
  toOrderLineRequest,
} from './purchase-order-lines';
import { PurchaseOrder } from './purchase-orders.api';

const ORDER: PurchaseOrder = {
  id: 9,
  lines: [
    { id: 1, itemId: 4, quantity: 5, remainingQuantity: 3 },
    { id: 2, itemId: 5, quantity: 2, remainingQuantity: 0 },
  ],
};

describe('orderLineForm', () => {
  it('takes a saved line with its own date and warehouse', () => {
    const line = orderLineForm({
      id: 1,
      itemId: 4,
      quantity: 5,
      unitPriceNet: 10,
      deliveryDate: '2026-12-28',
      warehouseId: 2,
    });

    expect(line.getRawValue()).toEqual(
      expect.objectContaining({ itemId: 4, deliveryDate: '2026-12-28', warehouseId: 2 }),
    );
  });
});

describe('toOrderLineRequest', () => {
  const value = {
    ...orderLineForm({ itemId: 4, quantity: 5, unitPriceNet: 10 }).getRawValue(),
    deliveryDate: '2026-12-28',
    warehouseId: 2,
  };

  it('names the line date and warehouse only while lines are split', () => {
    expect(toOrderLineRequest(value, true)).toEqual(
      expect.objectContaining({ itemId: 4, deliveryDate: '2026-12-28', warehouseId: 2 }),
    );
    expect(toOrderLineRequest(value, false)).toEqual(
      expect.objectContaining({ deliveryDate: undefined, warehouseId: undefined }),
    );
    expect(toOrderLineRequest({ ...value, deliveryDate: '', warehouseId: null }, true)).toEqual(
      expect.objectContaining({ deliveryDate: undefined, warehouseId: undefined }),
    );
  });
});

describe('hasOwnSchedule', () => {
  it('is true once a line names its own date or warehouse', () => {
    expect(hasOwnSchedule(null)).toBe(false);
    expect(hasOwnSchedule(ORDER)).toBe(false);
    expect(hasOwnSchedule({ id: 1, lines: [{ warehouseId: 2 }] })).toBe(true);
    expect(hasOwnSchedule({ id: 1, lines: [{ deliveryDate: '2026-12-28' }] })).toBe(true);
  });
});

describe('fillSchedule', () => {
  it('copies the order date and warehouse onto lines without their own', () => {
    const blank = orderLineForm();
    const own = orderLineForm({ deliveryDate: '2026-12-28', warehouseId: 2 });

    fillSchedule([blank, own], '2026-12-20', 1);

    expect(blank.getRawValue()).toEqual(
      expect.objectContaining({ deliveryDate: '2026-12-20', warehouseId: 1 }),
    );
    expect(own.getRawValue()).toEqual(
      expect.objectContaining({ deliveryDate: '2026-12-28', warehouseId: 2 }),
    );
  });
});

describe('remainingLines', () => {
  it('keeps the lines still to receive', () => {
    expect(remainingLines(ORDER).map((line) => line.id)).toEqual([1]);
    expect(remainingLines({ id: 1 })).toEqual([]);
  });
});
