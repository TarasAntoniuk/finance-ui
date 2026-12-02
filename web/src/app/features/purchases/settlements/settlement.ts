import { Schemas } from '../../../core/api/models';

export type Payable = Schemas['CounterpartyPayable'] & {
  readonly counterpartyId: number;
  readonly currencyCode: string;
  readonly balance: number;
  readonly overdue: number;
};

export type OpenItem = Schemas['OpenItemResponse'] & {
  readonly documentType: string;
  readonly documentId: number;
  readonly openAmount: number;
};

export type ContractBalance = Schemas['ContractBalance'] & {
  readonly contractId: number;
  readonly balance: number;
  readonly overdue: number;
  readonly documents: readonly OpenItem[];
};

export type CounterpartyBalance = Schemas['CounterpartyBalance'] & {
  readonly counterpartyId: number;
  readonly currencyCode: string;
  readonly balance: number;
  readonly overdue: number;
  readonly contracts: readonly ContractBalance[];
};

/** Net balance with what of it is overdue; positive: we owe, negative: we prepaid. */
export interface Balance {
  readonly balance: number;
  readonly overdue: number;
}

export const INVOICE_DOCUMENT = 'PurchaseInvoice';
export const PAYMENT_DOCUMENT = 'BankPayment';
export const PAYABLES_ROUTE = '/settlements/payables';
export const BALANCES_ROUTE = '/settlements/balances';

export type PayableState = 'OVERDUE' | 'OPEN' | 'PREPAID' | 'SETTLED';
export type OpenItemState = 'OVERDUE' | 'UNPAID' | 'PREPAYMENT';

export interface CurrencyPayables {
  readonly currency: string;
  readonly balance: number;
  readonly overdue: number;
}

/** Positive balance: we owe; negative: we prepaid. Overdue wins because it needs action. */
export function payableState(payable: Balance): PayableState {
  if (payable.overdue > 0) {
    return 'OVERDUE';
  }
  if (payable.balance > 0) {
    return 'OPEN';
  }
  return payable.balance < 0 ? 'PREPAID' : 'SETTLED';
}

/** Positive open amount: an unpaid invoice; negative: a prepayment not used yet. */
export function openItemState(item: OpenItem): OpenItemState {
  if (item.openAmount < 0) {
    return 'PREPAYMENT';
  }
  return item.overdue ? 'OVERDUE' : 'UNPAID';
}

export function documentLabel(item: OpenItem): string {
  if (item.documentType === INVOICE_DOCUMENT) {
    return `Invoice #${item.documentId}`;
  }
  if (item.documentType === PAYMENT_DOCUMENT) {
    return `Payment #${item.documentId}`;
  }
  return `${item.documentType} #${item.documentId}`;
}

/** Net balance and overdue amount per currency, ordered by currency code. */
export function totalsByCurrency(
  payables: readonly (Balance & { readonly currencyCode: string })[],
): CurrencyPayables[] {
  const totals = new Map<string, { balance: number; overdue: number }>();
  for (const payable of payables) {
    const total = totals.get(payable.currencyCode) ?? { balance: 0, overdue: 0 };
    total.balance += payable.balance;
    total.overdue += payable.overdue;
    totals.set(payable.currencyCode, total);
  }
  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, total]) => ({
      currency,
      balance: roundCents(total.balance),
      overdue: roundCents(total.overdue),
    }));
}

const CENTS = 100;

function roundCents(amount: number): number {
  return Math.round(amount * CENTS) / CENTS;
}
