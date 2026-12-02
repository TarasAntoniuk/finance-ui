import { formatPercent, formatUnit, formatVat } from './item-codes';

describe('item codes', () => {
  it('labels a known unit and keeps the code visible', () => {
    expect(formatUnit('HUR')).toBe('HUR · hours');
  });

  it('shows an unknown unit code as it is', () => {
    expect(formatUnit('XYZ')).toBe('XYZ');
    expect(formatUnit(null)).toBe('—');
  });

  it('labels a VAT category with its rate', () => {
    expect(formatVat('S', 20)).toBe('S · Standard rate 20%');
    expect(formatVat('AE', 0)).toBe('AE · Reverse charge 0%');
    expect(formatVat('E')).toBe('E · Exempt');
  });

  it('prints rates with at most two decimals', () => {
    expect(formatPercent(7.5)).toBe('7.5%');
    expect(formatPercent(19.999)).toBe('20%');
  });
});
