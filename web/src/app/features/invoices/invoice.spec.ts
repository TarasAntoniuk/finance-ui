import { invoiceActions, invoiceTitle } from './purchase-invoice';

describe('purchase invoice actions', () => {
  it('lets writers edit and post a draft, and only admins delete it', () => {
    expect(invoiceActions('DRAFT', { canWrite: true, isAdmin: false })).toEqual(['edit', 'post']);
    expect(invoiceActions('DRAFT', { canWrite: true, isAdmin: true })).toEqual([
      'edit',
      'post',
      'delete',
    ]);
  });

  it('offers only unpost on a posted invoice', () => {
    expect(invoiceActions('POSTED', { canWrite: true, isAdmin: true })).toEqual(['unpost']);
  });

  it('offers nothing to read-only users or on cancelled invoices', () => {
    expect(invoiceActions('DRAFT', { canWrite: false, isAdmin: false })).toEqual([]);
    expect(invoiceActions('CANCELLED', { canWrite: true, isAdmin: true })).toEqual([]);
  });

  it('names an invoice by the supplier number', () => {
    expect(invoiceTitle({ supplierInvoiceNumber: 'INV-7' })).toBe('Invoice INV-7');
    expect(invoiceTitle({})).toBe('Invoice');
  });
});
