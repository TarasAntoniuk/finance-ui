import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../core/api/api-base-url';
import { StockApi, StockQuery } from './stock.api';

const API = 'http://api.test';
const NO_FILTERS: StockQuery = {
  organizationId: null,
  warehouseId: null,
  itemId: null,
  lotId: null,
  supplierId: null,
  groupBy: [],
};

describe('StockApi', () => {
  function setUp() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    return { api: TestBed.inject(StockApi), http: TestBed.inject(HttpTestingController) };
  }

  it('asks for balances at a date, grouped by every chosen dimension', () => {
    const { api, http } = setUp();
    const query: StockQuery = {
      organizationId: 2,
      warehouseId: null,
      itemId: 7,
      lotId: null,
      supplierId: null,
      groupBy: ['WAREHOUSE', 'LOT'],
    };

    api.balances('2026-11-30', query).subscribe();

    http
      .expectOne(
        `${API}/api/inventory/reports/balances?date=2026-11-30&organizationId=2&itemId=7&groupBy=WAREHOUSE&groupBy=LOT`,
      )
      .flush({ lines: [] });
    http.verify();
  });

  it('asks for the current stock without a grouping', () => {
    const { api, http } = setUp();

    api
      .availability({
        ...NO_FILTERS,
        organizationId: 1,
        warehouseId: 2,
        lotId: 5,
        groupBy: ['LOT'],
      })
      .subscribe();

    http.expectOne(`${API}/api/inventory/stock?organizationId=1&warehouseId=2`).flush([]);
    http.verify();
  });

  it('asks for turnovers of a period and leaves out filters that are not set', () => {
    const { api, http } = setUp();

    api
      .turnovers(
        { start: '2026-11-01', end: '2026-11-30' },
        { ...NO_FILTERS, warehouseId: 3, groupBy: ['ITEM'] },
      )
      .subscribe();

    http
      .expectOne(
        `${API}/api/inventory/reports/turnovers?from=2026-11-01&to=2026-11-30&warehouseId=3&groupBy=ITEM`,
      )
      .flush({ lines: [] });
    http.verify();
  });

  it('asks for the movements of a period by lot and supplier, without a grouping', () => {
    const { api, http } = setUp();

    api
      .movements(
        { start: '2026-11-01', end: '2026-11-30' },
        { ...NO_FILTERS, organizationId: 1, lotId: 9, supplierId: 4, groupBy: ['ITEM'] },
      )
      .subscribe();

    http
      .expectOne(
        `${API}/api/inventory/reports/movements?from=2026-11-01&to=2026-11-30&organizationId=1&lotId=9&supplierId=4`,
      )
      .flush({ lines: [] });
    http.verify();
  });

  it('downloads each report as a CSV file with the same parameters', () => {
    const { api, http } = setUp();
    const period = { start: '2026-11-01', end: '2026-11-30' };
    const query: StockQuery = { ...NO_FILTERS, itemId: 7, groupBy: ['ITEM'] };
    const received: Blob[] = [];

    api.balancesCsv('2026-11-30', query).subscribe((file) => received.push(file));
    api.turnoversCsv(period, query).subscribe((file) => received.push(file));
    api.movementsCsv(period, query).subscribe((file) => received.push(file));

    const requests = [
      `${API}/api/inventory/reports/balances.csv?date=2026-11-30&itemId=7&groupBy=ITEM`,
      `${API}/api/inventory/reports/turnovers.csv?from=2026-11-01&to=2026-11-30&itemId=7&groupBy=ITEM`,
      `${API}/api/inventory/reports/movements.csv?from=2026-11-01&to=2026-11-30&itemId=7`,
    ].map((url) => http.expectOne(url));
    for (const request of requests) {
      expect(request.request.headers.get('Accept')).toBe('text/csv');
      expect(request.request.responseType).toBe('blob');
      request.flush(new Blob(['a,b']));
    }
    expect(received).toHaveLength(3);
    http.verify();
  });
});
