import { BankDocument } from '../banking/bank-documents/bank-document';
import { translate } from '../../core/i18n/translate';
import { activeLocale } from '../../core/i18n/language';

export interface MonthFlow {
  readonly key: string;
  readonly label: string;
  readonly received: number;
  readonly paid: number;
}

export interface Ranked {
  readonly label: string;
  readonly amount: number;
}

const MONTH_KEY_LENGTH = 7;
const TOP_LIMIT = 5;

/** `2026-11` for a backend date-time or date string. */
export function monthKey(dateTime: string): string {
  return dateTime.slice(0, MONTH_KEY_LENGTH);
}

/** The keys of the `count` months ending with the month of `today`, oldest first. */
export function lastMonths(today: Date, count: number): { key: string; label: string }[] {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - (count - 1 - index), 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return { key, label: date.toLocaleString(activeLocale(), { month: 'short' }) };
  });
}

export function monthlyFlows(
  months: readonly { key: string; label: string }[],
  receipts: readonly BankDocument[],
  payments: readonly BankDocument[],
): MonthFlow[] {
  return months.map(({ key, label }) => ({
    key,
    label,
    received: sumIn(receipts, key),
    paid: sumIn(payments, key),
  }));
}

/** Largest totals per label, with the remainder folded into "Other". */
export function rankBy(
  documents: readonly BankDocument[],
  labelOf: (document: BankDocument) => string,
  limit = TOP_LIMIT,
): Ranked[] {
  const totals = new Map<string, number>();
  for (const document of documents) {
    const label = labelOf(document);
    totals.set(label, (totals.get(label) ?? 0) + document.amount);
  }
  const ranked = [...totals.entries()]
    .map(([label, amount]) => ({ label, amount }))
    .sort((a, b) => b.amount - a.amount);
  if (ranked.length <= limit) {
    return ranked;
  }
  const other = ranked.slice(limit - 1).reduce((total, item) => total + item.amount, 0);
  return [...ranked.slice(0, limit - 1), { label: translate('dashboard.other'), amount: other }];
}

/** Relative change in percent, or null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  return previous === 0 ? null : Math.round(((current - previous) / previous) * 100);
}

export function inMonth(documents: readonly BankDocument[], key: string): BankDocument[] {
  return documents.filter((document) => monthKey(document.transactionDateTime) === key);
}

function sumIn(documents: readonly BankDocument[], key: string): number {
  return inMonth(documents, key).reduce((total, document) => total + document.amount, 0);
}
