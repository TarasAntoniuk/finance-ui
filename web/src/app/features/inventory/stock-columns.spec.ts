import {
  dimensionColumns,
  movementsParams,
  nextGroupBy,
  quantitiesByUnit,
  stockAmount,
} from './stock-columns';
import { StockBalanceLine } from './stock.api';

const LINE: StockBalanceLine = {
  warehouse: { id: 1, code: 'MAIN', name: 'Main warehouse' },
  item: { id: 7, code: 'CHAIR', name: 'Office chair', unitCode: 'H87' },
  lot: { id: 3, label: 'INV-17 · Acme', receivedAt: '2026-07-05T10:00:00' },
  quantity: 12,
  cost: 1440,
};

describe('stock grouping', () => {
  it('brings the item along when a lot is chosen', () => {
    expect(nextGroupBy(['WAREHOUSE'], ['WAREHOUSE', 'LOT'])).toEqual(['WAREHOUSE', 'ITEM', 'LOT']);
  });

  it('drops the lot together with the item', () => {
    expect(nextGroupBy(['WAREHOUSE', 'ITEM', 'LOT'], ['WAREHOUSE', 'LOT'])).toEqual(['WAREHOUSE']);
  });

  it('keeps the previous grouping when nothing would be left', () => {
    expect(nextGroupBy(['ITEM', 'LOT'], ['LOT'])).toEqual(['ITEM', 'LOT']);
    expect(nextGroupBy(['ITEM'], [])).toEqual(['ITEM']);
  });

  it('keeps the dimensions in report order', () => {
    expect(nextGroupBy(['LOT', 'ITEM'], ['LOT', 'ITEM', 'WAREHOUSE'])).toEqual([
      'WAREHOUSE',
      'ITEM',
      'LOT',
    ]);
  });
});

describe('stock columns', () => {
  it('shows only the grouped dimensions, the item first on a phone card', () => {
    const columns = dimensionColumns<StockBalanceLine>(['WAREHOUSE', 'ITEM', 'LOT']);

    expect(columns.map((column) => [column.key, column.role])).toEqual([
      ['warehouse', 'detail'],
      ['item', 'title'],
      ['lot', 'subtitle'],
    ]);
    expect(columns.map((column) => column.value(LINE))).toEqual([
      'MAIN · Main warehouse',
      'CHAIR · Office chair',
      'INV-17 · Acme · 05.07.2026',
    ]);
  });

  it('leads with the warehouse when items are not grouped', () => {
    const columns = dimensionColumns<StockBalanceLine>(['WAREHOUSE']);

    expect(columns.map((column) => [column.key, column.role])).toEqual([['warehouse', 'title']]);
  });

  it('adds the quantity to the cost only for a single item', () => {
    expect(stockAmount(LINE, 12, 1440, true)).toBe('12 H87 · 1,440.00');
    expect(stockAmount(LINE, 12, 1440, false)).toBe('1,440.00');
  });
});

describe('stock totals and links', () => {
  it('lists one quantity per unit', () => {
    const totals = [
      { unitCode: 'H87', quantity: 12 },
      { unitCode: 'KGM', quantity: 2.5 },
    ];

    expect(quantitiesByUnit(totals, (total) => total.quantity)).toBe('12 H87 · 2.5 KGM');
    expect(quantitiesByUnit([], () => 1)).toBe('');
  });

  it("narrows the movements to the line and keeps the report's other filters", () => {
    const params = movementsParams(
      { item: LINE.item },
      { start: '2026-11-01', end: '2026-11-30' },
      {
        organizationId: 1,
        warehouseId: 2,
        itemId: null,
        lotId: null,
        supplierId: 6,
        groupBy: ['ITEM'],
      },
    );

    expect(params).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
      organization: 1,
      warehouse: 2,
      item: 7,
      supplier: 6,
    });
  });
});
