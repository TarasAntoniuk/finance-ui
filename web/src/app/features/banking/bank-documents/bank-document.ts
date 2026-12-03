import { InjectionToken } from '@angular/core';
import { ContractType, DocumentStatus, Schemas } from '../../../core/api/models';

type PaymentResponse = Schemas['BankPaymentResponseDto'];
type PaymentRequest = Schemas['BankPaymentRequestDto'];
type KindSpecificField = 'paymentType' | 'outgoingDocumentNumber' | 'allocations';

/**
 * Part of a document assigned to one invoice. Payments name a purchase invoice and receipts a sales
 * invoice; the API layer maps the field.
 */
export interface DocumentAllocation {
  readonly invoiceId: number;
  readonly amount: number;
}

/**
 * A bank payment or receipt in one shape. The two DTOs differ only in the names of
 * their type and document-number fields; the API layer maps those to `type` and `documentNumber`.
 */
export type BankDocument = Omit<PaymentResponse, KindSpecificField> & {
  readonly id: number;
  readonly status: DocumentStatus;
  readonly type: string;
  readonly documentNumber?: string;
  readonly allocations?: readonly DocumentAllocation[];
};

export type BankDocumentRequest = Omit<PaymentRequest, KindSpecificField> & {
  readonly type: string;
  readonly documentNumber?: string;
  readonly allocations?: readonly DocumentAllocation[];
};

export type BankDocumentTexts = 'banking.payments' | 'banking.receipts';

export interface BankDocumentKind {
  readonly resource: string;
  readonly title: string;
  /** Prefix of this kind's own texts: `${texts}.posted`. */
  readonly texts: BankDocumentTexts;
  readonly typeField: 'paymentType' | 'receiptType';
  readonly numberField: 'outgoingDocumentNumber' | 'incomingDocumentNumber';
  readonly numberLabel: string;
  /** The backend enum with labels; overrides the generated schema, whose `allowableValues` are stale. */
  readonly types: Readonly<Record<string, string>>;
  /** Types that write counterparty settlements, with the type of contract they need. */
  readonly settlementContracts: Readonly<Partial<Record<string, ContractType>>>;
  /** Types that settle invoices and may carry invoice allocations. */
  readonly settlesInvoices: readonly string[];
  /** Settlement document type of the invoices this kind settles: `PurchaseInvoice`. */
  readonly settledInvoiceDocument: string;
  /** Request and response field naming the invoice of an allocation. */
  readonly allocationField: 'purchaseInvoiceId' | 'salesInvoiceId';
}

/** The contract type `type` settles under, or null when it writes no settlements. */
export function contractTypeFor(kind: BankDocumentKind, type: string | null): ContractType | null {
  return type === null ? null : (kind.settlementContracts[type] ?? null);
}

export function needsContract(kind: BankDocumentKind, type: string | null): boolean {
  return contractTypeFor(kind, type) !== null;
}

export function settlesInvoices(kind: BankDocumentKind, type: string | null): boolean {
  return type !== null && kind.settlesInvoices.includes(type);
}

export const BANK_DOCUMENT_KIND = new InjectionToken<BankDocumentKind>('BANK_DOCUMENT_KIND');

export function typeOptions(kind: BankDocumentKind): { value: string; label: string }[] {
  return Object.entries(kind.types).map(([value, label]) => ({ value, label }));
}

export function typeLabel(kind: BankDocumentKind, type: string): string {
  return kind.types[type] ?? type;
}
