import { isoDate, periodContaining, shiftPeriod } from './period';

describe('periods', () => {
  const november = new Date(2026, 10, 26);

  it.each([
    ['MONTH', '2026-11-01', '2026-11-30'],
    ['QUARTER', '2026-10-01', '2026-12-31'],
    ['YEAR', '2026-01-01', '2026-12-31'],
  ] as const)('finds the %s containing a date', (type, start, end) => {
    expect(periodContaining(type, november)).toEqual({ start, end });
  });

  it('handles February in a leap year', () => {
    expect(periodContaining('MONTH', new Date(2028, 1, 10)).end).toBe('2028-02-29');
  });

  it('moves across year boundaries', () => {
    expect(shiftPeriod('QUARTER', '2026-01-01', -1)).toEqual({
      start: '2025-10-01',
      end: '2025-12-31',
    });
    expect(shiftPeriod('MONTH', '2026-12-01', 1)).toEqual({
      start: '2027-01-01',
      end: '2027-01-31',
    });
  });

  it('formats local dates without timezone shifts', () => {
    expect(isoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
