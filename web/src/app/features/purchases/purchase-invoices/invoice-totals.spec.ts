import { invoiceTotals, lineNet } from './invoice-totals';

describe('invoiceTotals', () => {
  it('rounds each line net half up to cents', () => {
    expect(lineNet(3, 0.335)).toBe(1.01);
    expect(lineNet(1.5, 33.3333)).toBe(50);
    expect(lineNet(0.0001, 0.0001)).toBe(0);
  });

  it('computes VAT once per category and rate, not per line', () => {
    const line = { quantity: 1, unitPriceNet: 0.05, vatCategory: 'S' as const, vatRate: 10 };

    const totals = invoiceTotals([line, line, line]);

    expect(totals.totalNet).toBe(0.15);
    expect(totals.totalVat).toBe(0.02);
    expect(totals.totalGross).toBe(0.17);
  });

  it('keeps one breakdown row per category and rate', () => {
    const totals = invoiceTotals([
      { quantity: 10, unitPriceNet: 100, vatCategory: 'S', vatRate: 20 },
      { quantity: 1, unitPriceNet: 50, vatCategory: 'S', vatRate: 7 },
      { quantity: 2, unitPriceNet: 25, vatCategory: 'S', vatRate: 20 },
      { quantity: 1, unitPriceNet: 30, vatCategory: 'E', vatRate: 0 },
    ]);

    expect(totals.vatBreakdown).toEqual([
      { category: 'E', rate: 0, taxableAmount: 30, vatAmount: 0 },
      { category: 'S', rate: 7, taxableAmount: 50, vatAmount: 3.5 },
      { category: 'S', rate: 20, taxableAmount: 1050, vatAmount: 210 },
    ]);
    expect(totals.totalGross).toBe(1343.5);
  });

  it('avoids floating point drift', () => {
    const totals = invoiceTotals([
      { quantity: 3, unitPriceNet: 0.1, vatCategory: 'S', vatRate: 20 },
    ]);

    expect(totals.totalNet).toBe(0.3);
    expect(totals.totalVat).toBe(0.06);
  });

  it('leaves out lines that are not filled in yet', () => {
    const totals = invoiceTotals([
      { quantity: null, unitPriceNet: 10, vatCategory: 'S', vatRate: 20 },
      { quantity: 1, unitPriceNet: 10, vatCategory: null, vatRate: null },
    ]);

    expect(totals).toEqual({ totalNet: 0, totalVat: 0, totalGross: 0, vatBreakdown: [] });
  });
});
