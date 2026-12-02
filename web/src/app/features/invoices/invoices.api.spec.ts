import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { PurchaseInvoicesApi } from './purchase-invoices.api';

const API = 'http://api.test';

describe('PurchaseInvoicesApi', () => {
  let api: PurchaseInvoicesApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(PurchaseInvoicesApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists a page filtered by supplier and status', () => {
    let total = 0;
    api
      .list({ page: 1, size: 20 }, { supplierId: 7, status: 'DRAFT' })
      .subscribe((page) => (total = page.metadata.totalElements));

    http
      .expectOne(`${API}/api/purchase-invoices?page=1&size=20&supplierId=7&status=DRAFT`)
      .flush({ content: [{ id: 1 }], metadata: { totalElements: 1 } });
    expect(total).toBe(1);
  });

  it('lists without filters when none are chosen', () => {
    api.list({ page: 0, size: 20 }).subscribe();

    http.expectOne(`${API}/api/purchase-invoices?page=0&size=20`).flush({ content: [] });
  });

  it('creates, updates and deletes', () => {
    const request = {
      supplierId: 1,
      contractId: 3,
      supplierInvoiceNumber: 'A-1',
      issueDate: '2026-12-01',
      currencyId: 2,
      lines: [],
    };

    api.create(request).subscribe();
    api.update(5, request).subscribe();
    api.delete(5).subscribe();

    const create = http.expectOne((r) => r.method === 'POST');
    expect(create.request.url).toBe(`${API}/api/purchase-invoices`);
    expect(create.request.body).toEqual(request);
    create.flush({ id: 5 });
    http
      .expectOne((r) => r.method === 'PUT' && r.url === `${API}/api/purchase-invoices/5`)
      .flush({});
    http.expectOne((r) => r.method === 'DELETE').flush(null);
  });

  it('posts and unposts through their own endpoints', () => {
    api.post(5).subscribe();
    api.unpost(5).subscribe();

    expect(http.expectOne(`${API}/api/purchase-invoices/5/post`).request.method).toBe('POST');
    expect(http.expectOne(`${API}/api/purchase-invoices/5/unpost`).request.method).toBe('POST');
  });
});
