import { invoiceActions, invoiceTitle } from './invoice';
import { PURCHASE_INVOICES, SALES_INVOICES } from './invoice-kinds';

const WRITER = { canWrite: true, isAdmin: false };
const ADMIN = { canWrite: true, isAdmin: true };

describe('invoice actions', () => {
  it('lets writers edit and post a draft, and only admins delete it', () => {
    expect(invoiceActions(PURCHASE_INVOICES, { status: 'DRAFT' }, WRITER)).toEqual([
      'edit',
      'post',
    ]);
    expect(invoiceActions(PURCHASE_INVOICES, { status: 'DRAFT' }, ADMIN)).toEqual([
      'edit',
      'post',
      'delete',
    ]);
  });

  it('keeps a numbered sales draft, so the number series has no gaps', () => {
    expect(invoiceActions(SALES_INVOICES, { status: 'DRAFT' }, ADMIN)).toContain('delete');
    expect(
      invoiceActions(SALES_INVOICES, { status: 'DRAFT', number: 'SI-2026-00001' }, ADMIN),
    ).toEqual(['edit', 'post']);
  });

  it('lets an admin delete a purchase draft whatever its supplier number', () => {
    expect(invoiceActions(PURCHASE_INVOICES, { status: 'DRAFT', number: 'A-1' }, ADMIN)).toContain(
      'delete',
    );
  });

  it('offers only unpost on a posted invoice', () => {
    expect(invoiceActions(SALES_INVOICES, { status: 'POSTED' }, ADMIN)).toEqual(['unpost']);
  });

  it('offers nothing to read-only users or on cancelled invoices', () => {
    expect(
      invoiceActions(PURCHASE_INVOICES, { status: 'DRAFT' }, { canWrite: false, isAdmin: false }),
    ).toEqual([]);
    expect(invoiceActions(PURCHASE_INVOICES, { status: 'CANCELLED' }, ADMIN)).toEqual([]);
  });

  it('names an invoice by its number', () => {
    expect(invoiceTitle({ number: 'INV-7' })).toBe('Invoice INV-7');
    expect(invoiceTitle({})).toBe('Invoice');
  });
});
