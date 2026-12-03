import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of } from 'rxjs';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { signal } from '@angular/core';
import { Invoice, InvoiceKind } from './invoice';
import { InvoiceDetailsDialog } from './invoice-details-dialog';
import { PURCHASE_INVOICES, SALES_INVOICES } from './invoice-kinds';
import { InvoicesApi } from './invoices.api';

const POSTED: Invoice = {
  id: 5,
  counterpartyName: 'Acme',
  contractNumber: 'MAIN',
  number: 'A-1',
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

function render(
  canWrite: boolean,
  kind: InvoiceKind = PURCHASE_INVOICES,
  invoice: Invoice = POSTED,
): HTMLElement {
  TestBed.configureTestingModule({
    imports: [InvoiceDetailsDialog],
    providers: [
      { provide: InvoicesApi, useValue: { get: () => of(invoice) } },
      { provide: ActionRunner, useValue: { report: vi.fn() } },
      { provide: Viewport, useValue: { isHandset: signal(false) } },
      {
        provide: MAT_DIALOG_DATA,
        useValue: {
          kind,
          summary: { id: 5, number: invoice.number, status: 'DRAFT' },
          permissions: { canWrite, isAdmin: true },
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(InvoiceDetailsDialog);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('InvoiceDetailsDialog', () => {
  it('shows lines, VAT breakdown and server totals', () => {
    const text = render(true).textContent ?? '';

    expect(text).toContain('Invoice A-1');
    expect(text).toContain('Supplier');
    expect(text).toContain('Supplier invoice number');
    expect(text).toContain('MAIN');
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

  it('names the customer and our number on a sales invoice', () => {
    const text = render(true, SALES_INVOICES, { ...POSTED, number: 'SI-2026-00001' }).textContent;

    expect(text).toContain('Invoice SI-2026-00001');
    expect(text).toContain('Customer');
    expect(text).toContain('Invoice number');
  });

  it('shows the warehouse and the cost of goods a posted sale issued', () => {
    const sold: Invoice = {
      ...POSTED,
      number: 'SI-2026-00002',
      warehouseName: 'Main warehouse',
      costOfGoods: 61.5,
      lines: (POSTED.lines ?? []).map((line) => ({ ...line, costOfGoods: 61.5 })),
    };
    const text = render(true, SALES_INVOICES, sold).textContent ?? '';

    expect(text).toContain('Main warehouse');
    expect(text).toContain('Cost of goods');
    expect(text).toContain('61.50');
  });

  it('offers to release the goods a sales draft holds', () => {
    const draft: Invoice = { ...POSTED, status: 'DRAFT', warehouseId: 1, reserved: true };
    const text = render(true, SALES_INVOICES, draft).textContent ?? '';

    expect(text).toContain('Goods held in the warehouse');
    expect(text).toContain('Release reservation');
  });

  it('leaves the cost of goods out when there is none', () => {
    expect(render(true).textContent).not.toContain('Cost of goods');
  });

  it('does not offer to delete a numbered sales draft', () => {
    const draft = { ...POSTED, status: 'DRAFT' as const, number: 'SI-2026-00001' };
    const text = render(true, SALES_INVOICES, draft).textContent ?? '';

    expect(text).toContain('Post');
    expect(text).not.toContain('Delete');
  });
});
