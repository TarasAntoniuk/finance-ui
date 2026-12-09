import { formatMoney, formatUnitPrice } from './money';

describe('formatMoney', () => {
  it('groups thousands and keeps two decimals', () => {
    expect(formatMoney(14725.2, 'EUR')).toBe('14,725.20 EUR');
  });

  it('omits the code when none is given', () => {
    expect(formatMoney(5)).toBe('5.00');
  });

  it('shows a dash for a missing amount', () => {
    expect(formatMoney(undefined, 'EUR')).toBe('—');
  });
});

describe('formatUnitPrice', () => {
  it('keeps two to four decimals', () => {
    expect(formatUnitPrice(1033.3333)).toBe('1,033.3333');
    expect(formatUnitPrice(120)).toBe('120.00');
  });

  it('shows a dash for a missing price', () => {
    expect(formatUnitPrice(null)).toBe('—');
  });
});
