import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { CounterpartiesApi } from './counterparties.api';

const API = 'http://api.test';

describe('CounterpartiesApi', () => {
  let api: CounterpartiesApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(CounterpartiesApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists a page', () => {
    let total = 0;
    api.list({ page: 2, size: 10 }).subscribe((page) => (total = page.metadata.totalElements));

    http
      .expectOne(`${API}/api/counterparties?page=2&size=10`)
      .flush({ content: [], metadata: { totalElements: 31 } });

    expect(total).toBe(31);
  });

  it('activates and deactivates with PATCH', () => {
    api.activate(3).subscribe();
    api.deactivate(3).subscribe();

    expect(http.expectOne(`${API}/api/counterparties/3/activate`).request.method).toBe('PATCH');
    expect(http.expectOne(`${API}/api/counterparties/3/deactivate`).request.method).toBe('PATCH');
  });
});
