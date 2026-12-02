import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../core/api/api-base-url';
import { PAYABLES, RECEIVABLES } from './settlement';
import { SettlementsApi } from './settlements.api';

const API = 'http://api.test';

describe('SettlementsApi', () => {
  let api: SettlementsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(SettlementsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads payables of the caller organization by default', () => {
    api.debts(PAYABLES).subscribe();

    http.expectOne(`${API}/api/settlements/payables`).flush([]);
  });

  it('reads receivables, limited to one organization when asked', () => {
    api.debts(RECEIVABLES, 3).subscribe();

    http.expectOne(`${API}/api/settlements/receivables?organizationId=3`).flush([]);
  });

  it('reads the open items of one counterparty', () => {
    api.openItems(7, 3).subscribe();

    http.expectOne(`${API}/api/settlements/counterparties/7/open-items?organizationId=3`).flush([]);
  });

  it('reads balances by contract, optionally for one organization and counterparty', () => {
    api.balances().subscribe();
    api.balances(3, 7).subscribe();

    http.expectOne(`${API}/api/settlements/balances`).flush([]);
    http.expectOne(`${API}/api/settlements/balances?organizationId=3&counterpartyId=7`).flush([]);
  });
});
