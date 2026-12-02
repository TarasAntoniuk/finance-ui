import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { BankDocument } from './bank-document';
import { BankDocumentDetailsDialog } from './bank-document-details-dialog';
import { PAYMENTS } from './bank-document-kinds';

const PAYMENT = {
  id: 4,
  status: 'POSTED',
  type: 'SUPPLIER_PAYMENT',
  transactionDateTime: '2026-11-26T10:30:00',
  amount: 1000,
  currency: { id: 2, code: 'EUR', name: 'Euro', numericCode: '978', minorUnit: 2 },
  allocations: [
    { purchaseInvoiceId: 12, amount: 400 },
    { purchaseInvoiceId: 13, amount: 600 },
  ],
} as BankDocument;

describe('BankDocumentDetailsDialog', () => {
  it('lists the invoices a payment settles', () => {
    TestBed.configureTestingModule({
      imports: [BankDocumentDetailsDialog],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: { kind: PAYMENTS, document: PAYMENT } }],
    });
    const fixture = TestBed.createComponent(BankDocumentDetailsDialog);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Supplier payment');
    expect(text).toContain('Settles invoice #12');
    expect(text).toContain('600.00 EUR');
  });
});
