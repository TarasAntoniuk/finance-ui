import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { PurchaseInvoiceSummary } from './purchase-invoice';
import { PurchaseInvoicesApi } from './purchase-invoices.api';
import { PurchaseInvoicesPage } from './purchase-invoices-page';

const INVOICE: PurchaseInvoiceSummary = {
  id: 5,
  supplierName: 'Acme',
  supplierInvoiceNumber: 'A-1',
  issueDate: '2026-12-01',
  dueDate: '2026-12-31',
  currencyCode: 'EUR',
  totalGross: 1200,
  status: 'DRAFT',
};

interface Page {
  filterByStatus(status: string): void;
  filterBySupplier(id: number | null): void;
  perform(action: string, invoice: PurchaseInvoiceSummary): Promise<void>;
  view(invoice: PurchaseInvoiceSummary): Promise<void>;
}

describe('PurchaseInvoicesPage', () => {
  const api = { list: vi.fn(), post: vi.fn(), unpost: vi.fn(), delete: vi.fn() };
  const actions = { run: vi.fn().mockResolvedValue(true), report: vi.fn() };
  const confirmation = { ask: vi.fn() };
  const dialog = { open: vi.fn() };

  function render(
    role: 'ADMIN' | 'USER' | 'GUEST' = 'USER',
  ): ComponentFixture<PurchaseInvoicesPage> {
    vi.clearAllMocks();
    api.list.mockReturnValue(
      of({
        content: [INVOICE],
        metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: 1 },
      }),
    );
    TestBed.configureTestingModule({
      imports: [PurchaseInvoicesPage],
      providers: [
        provideRouter([]),
        { provide: PurchaseInvoicesApi, useValue: api },
        { provide: ActionRunner, useValue: actions },
        { provide: Confirmation, useValue: confirmation },
        { provide: MatDialog, useValue: dialog },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        {
          provide: ReferenceDataApi,
          useValue: { counterparties: () => of([{ id: 7, name: 'Acme' }]) },
        },
        {
          provide: AuthService,
          useValue: { canWrite: signal(role !== 'GUEST'), isAdmin: signal(role === 'ADMIN') },
        },
      ],
    });
    const fixture = TestBed.createComponent(PurchaseInvoicesPage);
    fixture.detectChanges();
    return fixture;
  }

  const page = (fixture: ComponentFixture<PurchaseInvoicesPage>) =>
    fixture.componentInstance as unknown as Page;
  const text = (fixture: ComponentFixture<PurchaseInvoicesPage>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('lists invoices with supplier, number and gross total', () => {
    const fixture = render();

    expect(text(fixture)).toContain('A-1');
    expect(text(fixture)).toContain('Acme');
    expect(text(fixture)).toContain('1,200.00 EUR');
  });

  it('filters by supplier and status from the first page', () => {
    const fixture = render();

    page(fixture).filterBySupplier(7);
    page(fixture).filterByStatus('POSTED');
    fixture.detectChanges();

    expect(api.list).toHaveBeenLastCalledWith(
      { page: 0, size: 20 },
      { status: 'POSTED', supplierId: 7 },
    );
  });

  it('hides the create action from read-only users', () => {
    expect(text(render('GUEST'))).not.toContain('New invoice');
    TestBed.resetTestingModule();
    expect(text(render('USER'))).toContain('New invoice');
  });

  it('opens the editor for edit', async () => {
    const fixture = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await page(fixture).perform('edit', INVOICE);

    expect(navigate).toHaveBeenCalledWith(['/purchase-invoices', 5]);
  });

  it('posts and reloads the list', async () => {
    const fixture = render();
    api.post.mockReturnValue(of(null));

    await page(fixture).perform('post', INVOICE);

    expect(actions.run).toHaveBeenCalledWith(expect.anything(), 'Invoice posted');
    expect(api.post).toHaveBeenCalledWith(5);
  });

  it('unposts and deletes only after confirmation', async () => {
    const fixture = render('ADMIN');
    confirmation.ask.mockResolvedValue(false);

    await page(fixture).perform('unpost', { ...INVOICE, status: 'POSTED' });
    await page(fixture).perform('delete', INVOICE);

    expect(api.unpost).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('runs the action chosen in the details dialog', async () => {
    const fixture = render();
    api.post.mockReturnValue(of(null));
    dialog.open.mockReturnValue({ afterClosed: () => of('post') });

    await page(fixture).view(INVOICE);

    expect(dialog.open).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        data: { summary: INVOICE, permissions: { canWrite: true, isAdmin: false } },
      }),
    );
    expect(api.post).toHaveBeenCalledWith(5);
  });
});
