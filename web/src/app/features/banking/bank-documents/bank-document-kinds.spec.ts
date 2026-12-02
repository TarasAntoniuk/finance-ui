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

  it('asks for a supplier contract on documents that change supplier settlements', () => {
    expect(PAYMENTS.needsContract).toEqual(['SUPPLIER_PAYMENT', 'CONTRACTOR_PAYMENT']);
    expect(RECEIPTS.needsContract).toEqual(['SUPPLIER_REFUND']);
  });

  it('lets only payments that settle supplier debt carry invoice allocations', () => {
    expect(PAYMENTS.settlesInvoices).toEqual(['SUPPLIER_PAYMENT', 'CONTRACTOR_PAYMENT']);
    expect(RECEIPTS.settlesInvoices).toBeUndefined();
  });
});
