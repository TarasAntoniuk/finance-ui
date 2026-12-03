import { InjectionToken } from '@angular/core';
import { DocumentStatus, Schemas } from '../../../core/api/models';

type PaymentResponse = Schemas['BankPaymentResponseDto'];
type PaymentRequest = Schemas['BankPaymentRequestDto'];
type KindSpecificField = 'paymentType' | 'outgoingDocumentNumber';

/**
 * A bank payment or receipt in one shape. The two DTOs differ only in the names of
 * their type and document-number fields; the API layer maps those to `type` and `documentNumber`.
 */
export type BankDocument = Omit<PaymentResponse, KindSpecificField> & {
  readonly id: number;
  readonly status: DocumentStatus;
  readonly type: string;
  readonly documentNumber?: string;
};

export type BankDocumentRequest = Omit<PaymentRequest, KindSpecificField> & {
  readonly type: string;
  readonly documentNumber?: string;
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
  /** Types that change supplier settlements and so need a supplier contract. */
  readonly needsContract?: readonly string[];
  /** Types that settle supplier invoices and may carry invoice allocations. */
  readonly settlesInvoices?: readonly string[];
}

export function needsContract(kind: BankDocumentKind, type: string | null): boolean {
  return type !== null && (kind.needsContract ?? []).includes(type);
}

export function settlesInvoices(kind: BankDocumentKind, type: string | null): boolean {
  return type !== null && (kind.settlesInvoices ?? []).includes(type);
}

export const BANK_DOCUMENT_KIND = new InjectionToken<BankDocumentKind>('BANK_DOCUMENT_KIND');

export function typeOptions(kind: BankDocumentKind): { value: string; label: string }[] {
  return Object.entries(kind.types).map(([value, label]) => ({ value, label }));
}

export function typeLabel(kind: BankDocumentKind, type: string): string {
  return kind.types[type] ?? type;
}
