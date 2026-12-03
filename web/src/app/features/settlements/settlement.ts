import { InjectionToken } from '@angular/core';
import { ContractType, Schemas } from '../../core/api/models';
import { translate } from '../../core/i18n/translate';

/** What one counterparty owes or is owed in one currency; positive means the debt is open. */
export type CounterpartyDebt = Schemas['CounterpartyPayable'] & {
  readonly counterpartyId: number;
  readonly currencyCode: string;
  readonly balance: number;
  readonly overdue: number;
};

/**
 * Amounts are from the organization's side: positive, we owe the counterparty; negative, the
 * counterparty owes us. `contractType` says which side the document belongs to.
 */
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

export interface Balance {
  readonly balance: number;
  readonly overdue: number;
}

/** One side of settlements: what we owe suppliers, or what customers owe us. */
export interface SettlementSide {
  readonly title: string;
  /** App route of the summary; a counterparty's open items live under it. */
  readonly route: string;
  /** `/api/settlements/<resource>`. */
  readonly resource: 'payables' | 'receivables';
  readonly contractType: ContractType;
  readonly emptyMessage: string;
}

export const PAYABLES: SettlementSide = {
  title: translate('nav.payables'),
  route: '/settlements/payables',
  resource: 'payables',
  contractType: 'SUPPLIER',
  emptyMessage: translate('settlements.payablesEmpty'),
};

export const RECEIVABLES: SettlementSide = {
  title: translate('nav.receivables'),
  route: '/settlements/receivables',
  resource: 'receivables',
  contractType: 'CUSTOMER',
  emptyMessage: translate('settlements.receivablesEmpty'),
};

export const SETTLEMENT_SIDE = new InjectionToken<SettlementSide>('SETTLEMENT_SIDE');

export const PURCHASE_INVOICE_DOCUMENT = 'PurchaseInvoice';
export const SALES_INVOICE_DOCUMENT = 'SalesInvoice';
export const PAYMENT_DOCUMENT = 'BankPayment';
export const RECEIPT_DOCUMENT = 'BankReceipt';

const DOCUMENT_NAMES: Readonly<Record<string, string>> = {
  [PURCHASE_INVOICE_DOCUMENT]: translate('settlements.documentTypes.PurchaseInvoice'),
  [SALES_INVOICE_DOCUMENT]: translate('settlements.documentTypes.SalesInvoice'),
  [PAYMENT_DOCUMENT]: translate('settlements.documentTypes.BankPayment'),
  [RECEIPT_DOCUMENT]: translate('settlements.documentTypes.BankReceipt'),
};

export type DebtState = 'OVERDUE' | 'OPEN' | 'PREPAID' | 'SETTLED';
export type OpenItemState = 'OVERDUE' | 'UNPAID' | 'PREPAYMENT';
export type BalanceState = 'OVERDUE' | 'OPEN' | 'SETTLED';

export interface CurrencyTotal {
  readonly currency: string;
  readonly balance: number;
  readonly overdue: number;
}

/** Payables and receivables: positive, the debt is open; negative, it was paid in advance. */
export function debtState(debt: Balance): DebtState {
  if (debt.overdue > 0) {
    return 'OVERDUE';
  }
  if (debt.balance > 0) {
    return 'OPEN';
  }
  return debt.balance < 0 ? 'PREPAID' : 'SETTLED';
}

/** An unpaid invoice of either side, or an advance not used yet, whatever the sign. */
export function openItemState(item: OpenItem): OpenItemState {
  if (debtOf(item) < 0) {
    return 'PREPAYMENT';
  }
  return item.overdue ? 'OVERDUE' : 'UNPAID';
}

/** Mixed sides net out on a balance, so its state says only whether anything is open or late. */
export function balanceState(balance: Balance): BalanceState {
  if (balance.overdue !== 0) {
    return 'OVERDUE';
  }
  return balance.balance === 0 ? 'SETTLED' : 'OPEN';
}

/** Which way a net amount goes, in words: `we owe`, `owed to us` or `settled`. */
export function balanceDirection(amount: number): string {
  if (amount > 0) {
    return translate('settlements.direction.weOwe');
  }
  return translate(amount < 0 ? 'settlements.direction.owedToUs' : 'settlements.direction.settled');
}

export function documentLabel(item: OpenItem): string {
  return translate('reports.documentRef', {
    document: DOCUMENT_NAMES[item.documentType] ?? item.documentType,
    id: item.documentId,
  });
}

/** Net balance and overdue amount per currency, ordered by currency code. */
export function totalsByCurrency(
  rows: readonly (Balance & { readonly currencyCode: string })[],
): CurrencyTotal[] {
  const totals = new Map<string, { balance: number; overdue: number }>();
  for (const row of rows) {
    const total = totals.get(row.currencyCode) ?? { balance: 0, overdue: 0 };
    total.balance += row.balance;
    total.overdue += row.overdue;
    totals.set(row.currencyCode, total);
  }
  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, total]) => ({
      currency,
      balance: roundCents(total.balance),
      overdue: roundCents(total.overdue),
    }));
}

/** The open amount as debt of whoever must pay: positive, unpaid; negative, paid in advance. */
function debtOf(item: OpenItem): number {
  return item.contractType === 'CUSTOMER' ? -item.openAmount : item.openAmount;
}

const CENTS = 100;

function roundCents(amount: number): number {
  return Math.round(amount * CENTS) / CENTS;
}
