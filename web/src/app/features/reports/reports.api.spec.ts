import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../core/api/api-base-url';
import { ReportsApi } from './reports.api';

const API = 'http://api.test';
const REPORTS = `${API}/api/v1/banking/reports`;
const NOVEMBER = { start: '2026-11-01', end: '2026-11-30' };

describe('ReportsApi', () => {
  let api: ReportsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(ReportsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('omits the organization when every organization is wanted', () => {
    api.balances('2026-11-26', null).subscribe();

    http.expectOne(`${REPORTS}/account-balances?asOfDate=2026-11-26`).flush({});
  });

  it('requests turnovers for an explicit range', () => {
    api.turnovers(NOVEMBER, 2).subscribe();

    http
      .expectOne(
        `${REPORTS}/account-turnovers?periodType=CUSTOM&startDate=2026-11-01&endDate=2026-11-30&organizationId=2`,
      )
      .flush({});
  });

  it('requests the movements of one account', () => {
    api.turnoverDetails(900002, NOVEMBER, 2).subscribe();

    http
      .expectOne(
        `${REPORTS}/account-turnovers/900002/details?startDate=2026-11-01&endDate=2026-11-30&organizationId=2`,
      )
      .flush({});
  });
});
