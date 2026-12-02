import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { BANKS } from '../entities/banks';
import { EXCHANGE_RATES } from '../entities/exchange-rates';
import { ITEMS } from '../entities/items';
import { EntityApi } from './entity.api';

const API = 'http://api.test';

describe('EntityApi', () => {
  let api: EntityApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(EntityApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads a paged resource with paging params', () => {
    api.page(EXCHANGE_RATES, { page: 3, size: 20 }).subscribe();

    http.expectOne(`${API}/api/exchange-rates?page=3&size=20`).flush({ content: [] });
  });

  it('sends the search text and the active-only flag', () => {
    api.page(ITEMS, { page: 0, size: 20 }, { search: 'cons', activeOnly: true }).subscribe();

    http.expectOne(`${API}/api/items?page=0&size=20&q=cons&activeOnly=true`).flush({ content: [] });
  });

  it('leaves out filters that are not set', () => {
    api.page(ITEMS, { page: 0, size: 20 }, { search: '', activeOnly: false }).subscribe();

    http.expectOne(`${API}/api/items?page=0&size=20`).flush({ content: [] });
  });

  it('reads rates for one date through the date filter path', () => {
    api.byDate(EXCHANGE_RATES, '2026-11-26').subscribe();

    http.expectOne(`${API}/api/exchange-rates/latest/2026-11-26`).flush([]);
  });

  it('refuses a date filter the resource does not have', () => {
    expect(() => api.byDate(BANKS, '2026-11-26')).toThrow('Banks has no date filter');
  });

  it('activates and deactivates with PATCH', () => {
    api.setActive(BANKS, 4, true).subscribe();
    api.setActive(BANKS, 4, false).subscribe();

    expect(http.expectOne(`${API}/api/banks/4/activate`).request.method).toBe('PATCH');
    expect(http.expectOne(`${API}/api/banks/4/deactivate`).request.method).toBe('PATCH');
  });

  it('updates and deletes by id', () => {
    api.update(BANKS, 4, { name: 'BBVA' }).subscribe();
    api.delete(BANKS, 4).subscribe();

    const update = http.expectOne((request) => request.method === 'PUT');
    expect(update.request.url).toBe(`${API}/api/banks/4`);
    expect(update.request.body).toEqual({ name: 'BBVA' });
    update.flush({});
    http.expectOne((request) => request.method === 'DELETE').flush(null);
  });
});
