import { formatMoney } from '../../shared/format/money';

export interface CurrencyTotal {
  readonly currency: string;
  readonly amount: string;
}

/** Turns `{ EUR: 1200.5 }` into tiles ordered by currency code. */
export function currencyTotals(
  totals: Readonly<Record<string, number>> | undefined,
): CurrencyTotal[] {
  return Object.entries(totals ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, amount]) => ({ currency, amount: formatMoney(amount) }));
}
