import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { BankPaymentsApi } from './bank-payments.api';

const API = 'http://api.test';

describe('BankPaymentsApi', () => {
  let api: BankPaymentsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(BankPaymentsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists a page and fills in missing metadata', () => {
    let total = -1;
    api.list({ page: 1, size: 20 }).subscribe((page) => (total = page.metadata.totalElements));

    const request = http.expectOne(`${API}/api/v1/bank-payments?page=1&size=20`);
    request.flush({ content: [{ id: 1 }] });

    expect(total).toBe(1);
  });

  it('lists by status through the status endpoint', () => {
    api.list({ page: 0, size: 10 }, 'DRAFT').subscribe();

    http.expectOne(`${API}/api/v1/bank-payments/status/DRAFT?page=0&size=10`).flush({});
  });

  it.each([
    ['post', 'POST', '/7/post', () => api.post(7)],
    ['unpost', 'POST', '/7/unpost', () => api.unpost(7)],
    ['delete', 'DELETE', '/7', () => api.delete(7)],
  ] as const)('%s sends %s to %s', (_action, method, suffix, call) => {
    (call() as Observable<unknown>).subscribe();

    const request = http.expectOne(`${API}/api/v1/bank-payments${suffix}`);
    expect(request.request.method).toBe(method);
    request.flush(null);
  });
});
