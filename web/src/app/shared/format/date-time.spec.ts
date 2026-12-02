import { formatDate, formatDateTime, nowForDateTimeInput } from './date-time';

describe('date formatting', () => {
  it('formats a LocalDateTime without shifting the timezone', () => {
    expect(formatDateTime('2026-11-20T11:00:00')).toBe('20.11.2026 11:00');
  });

  it('formats a LocalDate', () => {
    expect(formatDate('2026-01-03')).toBe('03.01.2026');
  });

  it.each([undefined, null, '', 'garbage'])('shows a dash for %s', (value) => {
    expect(formatDateTime(value)).toBe('—');
    expect(formatDate(value)).toBe('—');
  });

  it('produces the value a datetime-local input expects', () => {
    expect(nowForDateTimeInput(new Date(2026, 0, 5, 7, 9))).toBe('2026-01-05T07:09');
  });
});
