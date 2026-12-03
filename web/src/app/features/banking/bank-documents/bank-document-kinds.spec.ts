import { contractTypeFor } from './bank-document';
import { PAYMENTS, RECEIPTS } from './bank-document-kinds';

// The generated schema's enums for these fields are stale, so the backend enums
// (PaymentType, ReceiptType) are pinned here; update both sides together.
describe('bank document kinds', () => {
  it('offers every backend payment type', () => {
    expect(Object.keys(PAYMENTS.types)).toEqual([
      'SUPPLIER_PAYMENT',
      'SALARY',
      'TAX_PAYMENT',
      'LOAN_REPAYMENT',
      'CONTRACTOR_PAYMENT',
      'UTILITY_PAYMENT',
      'RENT',
      'REFUND',
      'CUSTOMER_REFUND',
      'INTERNAL_TRANSFER',
      'OTHER',
    ]);
  });

  it('offers every backend receipt type, including supplier refunds', () => {
    expect(Object.keys(RECEIPTS.types)).toEqual([
      'CUSTOMER_PAYMENT',
      'LOAN_RECEIVED',
      'INVESTMENT',
      'SUPPLIER_REFUND',
      'REFUND',
      'INTEREST_INCOME',
      'INTERNAL_TRANSFER',
      'OTHER_INCOME',
    ]);
  });

  it('asks for a contract of the side each settling document belongs to', () => {
    expect(contractTypeFor(PAYMENTS, 'SUPPLIER_PAYMENT')).toBe('SUPPLIER');
    expect(contractTypeFor(PAYMENTS, 'CONTRACTOR_PAYMENT')).toBe('SUPPLIER');
    expect(contractTypeFor(PAYMENTS, 'CUSTOMER_REFUND')).toBe('CUSTOMER');
    expect(contractTypeFor(RECEIPTS, 'CUSTOMER_PAYMENT')).toBe('CUSTOMER');
    expect(contractTypeFor(RECEIPTS, 'SUPPLIER_REFUND')).toBe('SUPPLIER');
    expect(contractTypeFor(PAYMENTS, 'REFUND')).toBeNull();
    expect(contractTypeFor(RECEIPTS, null)).toBeNull();
  });

  it('lets payments settle purchase invoices and customer payments settle sales invoices', () => {
    expect(PAYMENTS.settlesInvoices).toEqual(['SUPPLIER_PAYMENT', 'CONTRACTOR_PAYMENT']);
    expect(PAYMENTS.allocationField).toBe('purchaseInvoiceId');
    expect(RECEIPTS.settlesInvoices).toEqual(['CUSTOMER_PAYMENT']);
    expect(RECEIPTS.allocationField).toBe('salesInvoiceId');
    expect(RECEIPTS.settledInvoiceDocument).toBe('SalesInvoice');
  });
});
