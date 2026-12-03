import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../core/api/api-base-url';
import { Invoice, InvoiceRequest } from './invoice';
import { PURCHASE_INVOICES, SALES_INVOICES } from './invoice-kinds';
import { InvoicesApi } from './invoices.api';

const API = 'http://api.test';

const REQUEST: InvoiceRequest = {
  counterpartyId: 1,
  contractId: 3,
  number: 'A-1',
  issueDate: '2026-12-01',
  currencyId: 2,
  lines: [],
};

describe('InvoicesApi', () => {
  let api: InvoicesApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(InvoicesApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists purchase invoices filtered by supplier and status, in one shape', () => {
    let first: unknown;
    api
      .list(PURCHASE_INVOICES, { page: 1, size: 20 }, { counterpartyId: 7, status: 'DRAFT' })
      .subscribe((page) => (first = page.content[0]));

    http.expectOne(`${API}/api/purchase-invoices?page=1&size=20&supplierId=7&status=DRAFT`).flush({
      content: [{ id: 1, supplierId: 7, supplierName: 'Acme', supplierInvoiceNumber: 'A-1' }],
      metadata: { totalElements: 1 },
    });
    expect(first).toEqual({ id: 1, counterpartyId: 7, counterpartyName: 'Acme', number: 'A-1' });
  });

  it('lists sales invoices filtered by customer', () => {
    let first: unknown;
    api
      .list(SALES_INVOICES, { page: 0, size: 20 }, { counterpartyId: 9 })
      .subscribe((page) => (first = page.content[0]));

    http
      .expectOne(`${API}/api/sales-invoices?page=0&size=20&customerId=9`)
      .flush({ content: [{ id: 2, customerId: 9, customerName: 'Globex', number: null }] });
    expect(first).toMatchObject({ id: 2, counterpartyId: 9, counterpartyName: 'Globex' });
  });

  it('sends a purchase invoice with the supplier and its number', () => {
    let saved: Invoice | undefined;
    api.create(PURCHASE_INVOICES, REQUEST).subscribe((invoice) => (saved = invoice));

    const create = http.expectOne(`${API}/api/purchase-invoices`);
    expect(create.request.body).toEqual({
      supplierId: 1,
      supplierInvoiceNumber: 'A-1',
      contractId: 3,
      issueDate: '2026-12-01',
      currencyId: 2,
      lines: [],
    });
    create.flush({ id: 5, supplierId: 1, supplierInvoiceNumber: 'A-1', status: 'DRAFT' });
    expect(saved).toMatchObject({ id: 5, counterpartyId: 1, number: 'A-1' });
  });

  it('sends a sales invoice with the customer and no number', () => {
    api.update(SALES_INVOICES, 5, REQUEST).subscribe();

    const update = http.expectOne(`${API}/api/sales-invoices/5`);
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual({
      customerId: 1,
      contractId: 3,
      issueDate: '2026-12-01',
      currencyId: 2,
      lines: [],
    });
    update.flush({ id: 5 });
  });

  it('reads, deletes, posts and unposts through the kind resource', () => {
    api.get(SALES_INVOICES, 5).subscribe();
    api.delete(SALES_INVOICES, 5).subscribe();
    api.post(SALES_INVOICES, 5).subscribe();
    api.unpost(SALES_INVOICES, 5).subscribe();

    http.expectOne((r) => r.method === 'GET' && r.url === `${API}/api/sales-invoices/5`).flush({});
    http.expectOne((r) => r.method === 'DELETE').flush(null);
    expect(http.expectOne(`${API}/api/sales-invoices/5/post`).request.method).toBe('POST');
    expect(http.expectOne(`${API}/api/sales-invoices/5/unpost`).request.method).toBe('POST');
  });

  it('reserves and releases the goods of a sales draft', () => {
    api.reserve(SALES_INVOICES, 5).subscribe();
    api.release(SALES_INVOICES, 5).subscribe();

    expect(http.expectOne(`${API}/api/sales-invoices/5/reserve`).request.method).toBe('POST');
    expect(http.expectOne(`${API}/api/sales-invoices/5/release`).request.method).toBe('POST');
  });
});
