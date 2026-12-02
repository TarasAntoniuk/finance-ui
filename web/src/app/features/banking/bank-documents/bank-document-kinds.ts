import { BankDocumentKind } from './bank-document';

export const PAYMENTS: BankDocumentKind = {
  resource: '/api/v1/bank-payments',
  title: 'Payments',
  noun: 'payment',
  typeField: 'paymentType',
  numberField: 'outgoingDocumentNumber',
  numberLabel: 'Outgoing document number',
  types: {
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
  },
  needsContract: ['SUPPLIER_PAYMENT', 'CONTRACTOR_PAYMENT'],
  settlesInvoices: ['SUPPLIER_PAYMENT', 'CONTRACTOR_PAYMENT'],
};

export const RECEIPTS: BankDocumentKind = {
  resource: '/api/v1/bank-receipts',
  title: 'Receipts',
  noun: 'receipt',
  typeField: 'receiptType',
  numberField: 'incomingDocumentNumber',
  numberLabel: 'Incoming document number',
  types: {
    CUSTOMER_PAYMENT: 'Customer payment',
    LOAN_RECEIVED: 'Loan received',
    INVESTMENT: 'Investment',
    SUPPLIER_REFUND: 'Supplier refund',
    REFUND: 'Refund',
    INTEREST_INCOME: 'Interest income',
    INTERNAL_TRANSFER: 'Internal transfer',
    OTHER_INCOME: 'Other income',
  },
  needsContract: ['SUPPLIER_REFUND'],
};
