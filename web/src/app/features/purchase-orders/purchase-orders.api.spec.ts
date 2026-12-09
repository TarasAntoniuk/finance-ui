import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../core/api/api-base-url';
import { PurchaseOrderRequest, PurchaseOrdersApi } from './purchase-orders.api';

const API = 'http://api.test';
const ORDERS = `${API}/api/purchase-orders`;

const REQUEST: PurchaseOrderRequest = {
  supplierId: 1,
  contractId: 3,
  currencyId: 2,
  orderDate: '2026-12-01',
  deliveryDate: '2026-12-20',
  lines: [],
};

describe('PurchaseOrdersApi', () => {
  let api: PurchaseOrdersApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(PurchaseOrdersApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists orders filtered by supplier and status', () => {
    let total = -1;
    api
      .list({ page: 0, size: 20 }, { supplierId: 7, status: 'CONFIRMED' })
      .subscribe((page) => (total = page.metadata.totalElements));

    http.expectOne(`${ORDERS}?page=0&size=20&supplierId=7&status=CONFIRMED`).flush({
      content: [{ id: 1 }],
      metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: 1 },
    });
    expect(total).toBe(1);
  });

  it('lists every order without filters', () => {
    api.list({ page: 0, size: 20 }).subscribe();

    http.expectOne(`${ORDERS}?page=0&size=20`).flush({ content: [], metadata: {} });
  });

  it('reads, creates, updates and deletes orders', () => {
    api.get(5).subscribe();
    api.create(REQUEST).subscribe();
    api.update(5, REQUEST).subscribe();
    api.delete(5).subscribe();

    http.expectOne({ method: 'GET', url: `${ORDERS}/5` }).flush({ id: 5 });
    expect(http.expectOne({ method: 'POST', url: ORDERS }).request.body).toEqual(REQUEST);
    expect(http.expectOne({ method: 'PUT', url: `${ORDERS}/5` }).request.body).toEqual(REQUEST);
    http.expectOne({ method: 'DELETE', url: `${ORDERS}/5` }).flush(null);
  });

  it('changes the status of an order', () => {
    api.confirm(5).subscribe();
    api.unconfirm(5).subscribe();
    api.close(5).subscribe();
    api.reopen(5).subscribe();

    for (const action of ['confirm', 'unconfirm', 'close', 'reopen']) {
      http.expectOne({ method: 'POST', url: `${ORDERS}/5/${action}` }).flush({ id: 5 });
    }
  });

  it('asks for goods on the way, leaving out blank filters', () => {
    let lines: unknown[] = [];
    api
      .incoming({ organizationId: null, warehouseId: 4, itemId: undefined })
      .subscribe((result) => (lines = result));

    http.expectOne(`${ORDERS}/incoming?warehouseId=4`).flush([{ orderId: 1 }]);
    expect(lines).toHaveLength(1);
  });
});
