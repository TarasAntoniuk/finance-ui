import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { Confirmation } from '../../shared/ui/confirm-dialog/confirmation';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { INVOICE_KIND, InvoiceKind, InvoiceSummary } from './invoice';
import { PURCHASE_INVOICES, SALES_INVOICES } from './invoice-kinds';
import { InvoicesApi } from './invoices.api';
import { InvoicesPage } from './invoices-page';

const INVOICE: InvoiceSummary = {
  id: 5,
  counterpartyName: 'Acme',
  number: 'A-1',
  issueDate: '2026-12-01',
  dueDate: '2026-12-31',
  currencyCode: 'EUR',
  totalGross: 1200,
  status: 'DRAFT',
};

interface Page {
  filterByStatus(status: string): void;
  filterByCounterparty(id: number | null): void;
  perform(action: string, invoice: InvoiceSummary): Promise<void>;
  view(invoice: InvoiceSummary): Promise<void>;
}

describe('InvoicesPage', () => {
  const api = {
    list: vi.fn(),
    post: vi.fn(),
    unpost: vi.fn(),
    delete: vi.fn(),
    reserve: vi.fn(),
    release: vi.fn(),
  };
  const actions = { run: vi.fn().mockResolvedValue(true), report: vi.fn() };
  const confirmation = { ask: vi.fn() };
  const dialog = { open: vi.fn() };

  function render(
    role: 'ADMIN' | 'USER' | 'GUEST' = 'USER',
    kind: InvoiceKind = PURCHASE_INVOICES,
    content: readonly InvoiceSummary[] = [INVOICE],
  ): ComponentFixture<InvoicesPage> {
    vi.clearAllMocks();
    api.list.mockReturnValue(
      of({
        content,
        metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: content.length },
      }),
    );
    TestBed.configureTestingModule({
      imports: [InvoicesPage],
      providers: [
        provideRouter([]),
        { provide: INVOICE_KIND, useValue: kind },
        { provide: InvoicesApi, useValue: api },
        { provide: ActionRunner, useValue: actions },
        { provide: Confirmation, useValue: confirmation },
        { provide: MatDialog, useValue: dialog },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        {
          provide: ReferenceDataApi,
          useValue: {
            counterparties: () =>
              of([
                { id: 7, name: 'Acme', type: 'SUPPLIER' },
                { id: 8, name: 'Globex', type: 'CUSTOMER' },
                { id: 9, name: 'Initech', type: 'BOTH' },
              ]),
            organizations: () =>
              of([
                { id: 1, name: 'Bronya LLC' },
                { id: 2, name: 'Bronya FPE' },
              ]),
          },
        },
        {
          provide: AuthService,
          useValue: { canWrite: signal(role !== 'GUEST'), isAdmin: signal(role === 'ADMIN') },
        },
      ],
    });
    const fixture = TestBed.createComponent(InvoicesPage);
    fixture.detectChanges();
    return fixture;
  }

  const page = (fixture: ComponentFixture<InvoicesPage>) =>
    fixture.componentInstance as unknown as Page;
  const text = (fixture: ComponentFixture<InvoicesPage>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('lists invoices with counterparty, number and gross total', () => {
    const fixture = render();

    expect(text(fixture)).toContain('A-1');
    expect(text(fixture)).toContain('Acme');
    expect(text(fixture)).toContain('1,200.00 EUR');
  });

  it('names the organization of each invoice for administrators only', () => {
    const admin = render('ADMIN', PURCHASE_INVOICES, [
      { ...INVOICE, organizationId: 2 },
      { ...INVOICE, id: 2, organizationId: 3 },
    ]);

    expect(text(admin)).toContain('Organization');
    expect(text(admin)).toContain('Bronya FPE');
    expect(text(admin)).not.toContain('Bronya LLC');
  });

  it('shows no organization column to other users', () => {
    const fixture = render('USER');

    expect(text(fixture)).not.toContain('Organization');
  });

  it('filters by counterparty and status from the first page', () => {
    const fixture = render();

    page(fixture).filterByCounterparty(7);
    page(fixture).filterByStatus('POSTED');
    fixture.detectChanges();

    expect(api.list).toHaveBeenLastCalledWith(
      PURCHASE_INVOICES,
      { page: 0, size: 20 },
      { status: 'POSTED', counterpartyId: 7 },
    );
  });

  it('offers suppliers for purchases and customers for sales', () => {
    const counterparties = (fixture: ComponentFixture<InvoicesPage>) =>
      (fixture.componentInstance as unknown as { counterparties(): { name: string }[] })
        .counterparties()
        .map((counterparty) => counterparty.name);

    expect(counterparties(render())).toEqual(['Acme', 'Initech']);
    TestBed.resetTestingModule();
    expect(counterparties(render('USER', SALES_INVOICES))).toEqual(['Globex', 'Initech']);
  });

  it('titles the page and shows an unnumbered sales draft as such', () => {
    api.list.mockReturnValue(of({ content: [], metadata: { totalElements: 0 } }));
    const fixture = render('USER', SALES_INVOICES);
    api.list.mockReturnValue(
      of({
        content: [{ ...INVOICE, number: undefined }],
        metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: 1 },
      }),
    );
    page(fixture).filterByStatus('DRAFT');
    fixture.detectChanges();

    expect(text(fixture)).toContain('Sales invoices');
    expect(text(fixture)).toContain('Not numbered yet');
  });

  it('marks the sales drafts that hold their goods, and only sales lists have the column', () => {
    const fixture = render('USER', SALES_INVOICES);
    api.list.mockReturnValue(
      of({
        content: [{ ...INVOICE, warehouseId: 1, reserved: true }],
        metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: 1 },
      }),
    );
    page(fixture).filterByStatus('DRAFT');
    fixture.detectChanges();

    expect(text(fixture)).toContain('Goods reserved');
    TestBed.resetTestingModule();
    expect(text(render())).not.toContain('Reservation');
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

  it('opens sales invoices in their own editor', async () => {
    const fixture = render('USER', SALES_INVOICES);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await page(fixture).perform('edit', INVOICE);

    expect(navigate).toHaveBeenCalledWith(['/sales-invoices', 5]);
  });

  it('posts and reloads the list', async () => {
    const fixture = render();
    api.post.mockReturnValue(of(null));

    await page(fixture).perform('post', INVOICE);

    expect(actions.run).toHaveBeenCalledWith(expect.anything(), 'Invoice posted');
    expect(api.post).toHaveBeenCalledWith(PURCHASE_INVOICES, 5);
  });

  it('reserves and releases the goods of a sales draft', async () => {
    const fixture = render('USER', SALES_INVOICES);
    api.reserve.mockReturnValue(of(null));
    api.release.mockReturnValue(of(null));

    await page(fixture).perform('reserve', INVOICE);
    await page(fixture).perform('release', INVOICE);

    expect(api.reserve).toHaveBeenCalledWith(SALES_INVOICES, 5);
    expect(actions.run).toHaveBeenCalledWith(expect.anything(), 'Goods reserved');
    expect(actions.run).toHaveBeenCalledWith(expect.anything(), 'Reservation released');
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
        data: {
          kind: PURCHASE_INVOICES,
          summary: INVOICE,
          permissions: { canWrite: true, isAdmin: false },
        },
      }),
    );
    expect(api.post).toHaveBeenCalledWith(PURCHASE_INVOICES, 5);
  });
});
