import { activeLocale } from '../../core/i18n/language';

const FRACTION_DIGITS = 2;
const EMPTY_VALUE = '—';

const amountFormat = new Intl.NumberFormat(activeLocale(), {
  minimumFractionDigits: FRACTION_DIGITS,
  maximumFractionDigits: FRACTION_DIGITS,
});

/** Formats an amount with grouping and two decimals, followed by the currency code. */
export function formatMoney(amount: number | null | undefined, currencyCode = ''): string {
  if (amount === null || amount === undefined) {
    return EMPTY_VALUE;
  }
  const formatted = amountFormat.format(amount);
  return currencyCode ? `${formatted} ${currencyCode}` : formatted;
}

const RATE_FRACTION_DIGITS = 6;

const rateFormat = new Intl.NumberFormat(activeLocale(), {
  minimumFractionDigits: RATE_FRACTION_DIGITS,
  maximumFractionDigits: RATE_FRACTION_DIGITS,
});

/** Exchange rates keep six decimals, as the ECB publishes them. */
export function formatRate(rate: number | null | undefined): string {
  return rate === null || rate === undefined ? EMPTY_VALUE : rateFormat.format(rate);
}

/** Whole units with the currency sign, for headline figures: `€168,282`. */
export function formatCurrencyWhole(amount: number, currencyCode: string): string {
  try {
    return new Intl.NumberFormat(activeLocale(), {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${Math.round(amount).toLocaleString(activeLocale())} ${currencyCode}`;
  }
}

/** Short axis labels: `12k`, `1.2M`. */
export function formatCompact(amount: number): string {
  return new Intl.NumberFormat(activeLocale(), {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(amount);
}

const UNIT_PRICE_MAX_DIGITS = 4;

const unitPriceFormat = new Intl.NumberFormat(activeLocale(), {
  minimumFractionDigits: FRACTION_DIGITS,
  maximumFractionDigits: UNIT_PRICE_MAX_DIGITS,
});

/** Cost of one unit: two to four decimals, as the server keeps them. */
export function formatUnitPrice(price: number | null | undefined): string {
  return price === null || price === undefined ? EMPTY_VALUE : unitPriceFormat.format(price);
}
