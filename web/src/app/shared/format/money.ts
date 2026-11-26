const FRACTION_DIGITS = 2;
const EMPTY_VALUE = '—';

const amountFormat = new Intl.NumberFormat('en-US', {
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
