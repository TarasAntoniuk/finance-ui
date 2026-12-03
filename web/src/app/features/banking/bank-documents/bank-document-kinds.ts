import { BankDocumentKind } from './bank-document';
import { PURCHASE_INVOICE_DOCUMENT, SALES_INVOICE_DOCUMENT } from '../../settlements/settlement';
import { translate } from '../../../core/i18n/translate';

export const PAYMENTS: BankDocumentKind = {
  resource: '/api/v1/bank-payments',
  title: translate('banking.payments.title'),
  texts: 'banking.payments',
  typeField: 'paymentType',
  numberField: 'outgoingDocumentNumber',
  numberLabel: translate('banking.payments.numberLabel'),
  types: {
    SUPPLIER_PAYMENT: translate('banking.payments.types.SUPPLIER_PAYMENT'),
    SALARY: translate('banking.payments.types.SALARY'),
    TAX_PAYMENT: translate('banking.payments.types.TAX_PAYMENT'),
    LOAN_REPAYMENT: translate('banking.payments.types.LOAN_REPAYMENT'),
    CONTRACTOR_PAYMENT: translate('banking.payments.types.CONTRACTOR_PAYMENT'),
    UTILITY_PAYMENT: translate('banking.payments.types.UTILITY_PAYMENT'),
    RENT: translate('banking.payments.types.RENT'),
    REFUND: translate('banking.payments.types.REFUND'),
    CUSTOMER_REFUND: translate('banking.payments.types.CUSTOMER_REFUND'),
    INTERNAL_TRANSFER: translate('banking.payments.types.INTERNAL_TRANSFER'),
    OTHER: translate('banking.payments.types.OTHER'),
  },
  settlementContracts: {
    SUPPLIER_PAYMENT: 'SUPPLIER',
    CONTRACTOR_PAYMENT: 'SUPPLIER',
    CUSTOMER_REFUND: 'CUSTOMER',
  },
  settlesInvoices: ['SUPPLIER_PAYMENT', 'CONTRACTOR_PAYMENT'],
  settledInvoiceDocument: PURCHASE_INVOICE_DOCUMENT,
  allocationField: 'purchaseInvoiceId',
};

export const RECEIPTS: BankDocumentKind = {
  resource: '/api/v1/bank-receipts',
  title: translate('banking.receipts.title'),
  texts: 'banking.receipts',
  typeField: 'receiptType',
  numberField: 'incomingDocumentNumber',
  numberLabel: translate('banking.receipts.numberLabel'),
  types: {
    CUSTOMER_PAYMENT: translate('banking.receipts.types.CUSTOMER_PAYMENT'),
    LOAN_RECEIVED: translate('banking.receipts.types.LOAN_RECEIVED'),
    INVESTMENT: translate('banking.receipts.types.INVESTMENT'),
    SUPPLIER_REFUND: translate('banking.receipts.types.SUPPLIER_REFUND'),
    REFUND: translate('banking.receipts.types.REFUND'),
    INTEREST_INCOME: translate('banking.receipts.types.INTEREST_INCOME'),
    INTERNAL_TRANSFER: translate('banking.receipts.types.INTERNAL_TRANSFER'),
    OTHER_INCOME: translate('banking.receipts.types.OTHER_INCOME'),
  },
  settlementContracts: {
    CUSTOMER_PAYMENT: 'CUSTOMER',
    SUPPLIER_REFUND: 'SUPPLIER',
  },
  settlesInvoices: ['CUSTOMER_PAYMENT'],
  settledInvoiceDocument: SALES_INVOICE_DOCUMENT,
  allocationField: 'salesInvoiceId',
};
