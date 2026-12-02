import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { signal } from '@angular/core';
import { PurchaseInvoice } from './purchase-invoice';
import { PurchaseInvoiceDetailsDialog } from './purchase-invoice-details-dialog';
import { PurchaseInvoicesApi } from './purchase-invoices.api';

const POSTED: PurchaseInvoice = {
  id: 5,
  supplierName: 'Acme',
  supplierInvoiceNumber: 'A-1',
  issueDate: '2026-12-01',
  currencyCode: 'EUR',
  status: 'POSTED',
  totalNet: 100,
  totalVat: 20,
  totalGross: 120,
  vatBreakdown: [{ category: 'S', rate: 20, taxableAmount: 100, vatAmount: 20 }],
  lines: [
    {
      itemName: 'Consulting',
      quantity: 1.5,
      unitCode: 'HUR',
      unitPriceNet: 66.6667,
      lineNet: 100,
      vatCategory: 'S',
      vatRate: 20,
    },
  ],
};

function render(canWrite: boolean): HTMLElement {
  TestBed.configureTestingModule({
    imports: [PurchaseInvoiceDetailsDialog],
    providers: [
      { provide: PurchaseInvoicesApi, useValue: { get: () => of(POSTED) } },
      { provide: ActionRunner, useValue: { report: vi.fn() } },
      { provide: Viewport, useValue: { isHandset: signal(false) } },
      {
        provide: MAT_DIALOG_DATA,
        useValue: {
          summary: { id: 5, supplierInvoiceNumber: 'A-1', status: 'DRAFT' },
          permissions: { canWrite, isAdmin: false },
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(PurchaseInvoiceDetailsDialog);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PurchaseInvoiceDetailsDialog', () => {
  it('shows lines, VAT breakdown and server totals', () => {
    const text = render(true).textContent ?? '';

    expect(text).toContain('Invoice A-1');
    expect(text).toContain('Consulting');
    expect(text).toContain('1.5 HUR · hours');
    expect(text).toContain('S · Standard rate 20%');
    expect(text).toContain('120.00 EUR');
  });

  it('offers the actions of the loaded status', () => {
    const text = render(true).textContent ?? '';

    expect(text).toContain('Unpost');
    expect(text).not.toContain('Edit');
  });

  it('offers no actions to read-only users', () => {
    expect(render(false).textContent).not.toContain('Unpost');
  });
});
