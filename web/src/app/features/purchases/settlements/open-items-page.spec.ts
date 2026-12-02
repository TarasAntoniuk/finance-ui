import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { PAYMENTS } from '../../banking/bank-documents/bank-document-kinds';
import { BankDocumentsApi } from '../../banking/bank-documents/bank-documents.api';
import { OpenItemsPage } from './open-items-page';
import { OpenItem } from './settlement';
import { SettlementsApi } from './settlements.api';

const INVOICE: OpenItem = {
  documentType: 'PurchaseInvoice',
  documentId: 12,
  currencyCode: 'EUR',
  documentDate: '2026-11-01',
  dueDate: '2026-11-30',
  openAmount: 400,
  overdue: true,
};
const PREPAYMENT: OpenItem = {
  documentType: 'BankPayment',
  documentId: 4,
  currencyCode: 'EUR',
  documentDate: '2026-11-15',
  openAmount: -150,
  overdue: false,
};

interface Page {
  openDocument(item: OpenItem): Promise<void>;
}

describe('OpenItemsPage', () => {
  const api = { openItems: vi.fn() };
  const payments = { get: vi.fn() };
  const dialog = { open: vi.fn() };

  async function render(organization?: string): Promise<ComponentFixture<OpenItemsPage>> {
    vi.clearAllMocks();
    api.openItems.mockReturnValue(of([INVOICE, PREPAYMENT]));
    TestBed.configureTestingModule({
      imports: [OpenItemsPage],
      providers: [
        provideRouter([]),
        { provide: SettlementsApi, useValue: api },
        { provide: BankDocumentsApi, useValue: payments },
        { provide: MatDialog, useValue: dialog },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
      ],
    });
    const fixture = TestBed.createComponent(OpenItemsPage);
    fixture.componentRef.setInput('counterpartyId', '7');
    fixture.componentRef.setInput('name', 'Acme');
    if (organization) {
      fixture.componentRef.setInput('organization', organization);
    }
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  const text = (fixture: ComponentFixture<OpenItemsPage>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('loads the open items of the counterparty in the chosen organization', async () => {
    await render('3');

    expect(api.openItems).toHaveBeenCalledWith(7, 3);
  });

  it('labels unpaid invoices and prepayments instead of showing a minus', async () => {
    const fixture = await render();

    expect(api.openItems).toHaveBeenCalledWith(7, null);
    expect(text(fixture)).toContain('Acme');
    expect(text(fixture)).toContain('Invoice #12');
    expect(text(fixture)).toContain('Overdue');
    expect(text(fixture)).toContain('Prepayment');
    expect(text(fixture)).toContain('150.00 EUR');
    expect(text(fixture)).not.toContain('-150.00');
  });

  it('opens an invoice in the invoice page', async () => {
    const fixture = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await (fixture.componentInstance as unknown as Page).openDocument(INVOICE);

    expect(navigate).toHaveBeenCalledWith(['/purchase-invoices', 12]);
  });

  it('shows a prepayment as the payment it came from', async () => {
    const fixture = await render();
    const payment = { id: 4, status: 'POSTED', type: 'SUPPLIER_PAYMENT' };
    payments.get.mockReturnValue(of(payment));

    await (fixture.componentInstance as unknown as Page).openDocument(PREPAYMENT);

    expect(payments.get).toHaveBeenCalledWith(PAYMENTS, 4);
    expect(dialog.open).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ data: { kind: PAYMENTS, document: payment } }),
    );
  });
});
