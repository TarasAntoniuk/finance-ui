import { BankDocument } from '../banking/bank-documents/bank-document';
import { lastMonths, monthlyFlows, percentChange, rankBy } from './dashboard-figures';

const doc = (date: string, amount: number, counterparty = 'A'): BankDocument =>
  ({
    id: 1,
    status: 'POSTED',
    type: 'RENT',
    transactionDateTime: `${date}T10:00:00`,
    amount,
    counterparty: { name: counterparty },
  }) as BankDocument;

describe('dashboard figures', () => {
  it('lists the last months oldest first', () => {
    expect(lastMonths(new Date(2026, 0, 15), 3).map((month) => month.key)).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
    ]);
  });

  it('sums money in and out per month', () => {
    const months = lastMonths(new Date(2026, 10, 26), 2);
    const flows = monthlyFlows(
      months,
      [doc('2026-11-03', 12000), doc('2026-10-03', 9000)],
      [doc('2026-11-10', 1500), doc('2026-11-20', 2500)],
    );

    expect(flows).toEqual([
      { key: '2026-10', label: 'Oct', received: 9000, paid: 0 },
      { key: '2026-11', label: 'Nov', received: 12000, paid: 4000 },
    ]);
  });

  it('ranks the largest totals and folds the rest into Other', () => {
    const documents = ['A', 'B', 'C', 'D'].map((name, index) =>
      doc('2026-11-01', 100 - index, name),
    );

    expect(rankBy(documents, (document) => document.counterparty?.name ?? '', 3)).toEqual([
      { label: 'A', amount: 100 },
      { label: 'B', amount: 99 },
      { label: 'Other', amount: 195 },
    ]);
  });

  it('reports change only when there is a base', () => {
    expect(percentChange(4635, 4538)).toBe(2);
    expect(percentChange(10, 0)).toBeNull();
  });
});
