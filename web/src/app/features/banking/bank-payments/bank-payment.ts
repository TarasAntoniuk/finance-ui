import { DocumentStatus, Schemas } from '../../../core/api/models';

/**
 * The backend's PaymentType enum. Overrides the generated schema, whose
 * `allowableValues` annotation on BaseBankPaymentDto is out of date.
 */
export const PAYMENT_TYPES = {
  SUPPLIER_PAYMENT: 'Supplier payment',
  SALARY: 'Salary',
  TAX_PAYMENT: 'Tax payment',
  LOAN_REPAYMENT: 'Loan repayment',
  CONTRACTOR_PAYMENT: 'Contractor payment',
  UTILITY_PAYMENT: 'Utility payment',
  RENT: 'Rent',
  REFUND: 'Refund',
  INTERNAL_TRANSFER: 'Internal transfer',
  OTHER: 'Other',
} as const;

export type PaymentType = keyof typeof PAYMENT_TYPES;

export const PAYMENT_TYPE_OPTIONS = Object.entries(PAYMENT_TYPES).map(([value, label]) => ({
  value: value as PaymentType,
  label,
}));

export type BankPayment = Omit<Schemas['BankPaymentResponseDto'], 'paymentType'> & {
  readonly id: number;
  readonly paymentType: PaymentType;
  readonly status: DocumentStatus;
};

export type BankPaymentRequest = Omit<Schemas['BankPaymentRequestDto'], 'paymentType'> & {
  readonly paymentType: PaymentType;
};

export function paymentTypeLabel(type: PaymentType): string {
  return PAYMENT_TYPES[type] ?? type;
}
