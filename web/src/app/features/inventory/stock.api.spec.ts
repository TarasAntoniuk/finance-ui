import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../core/api/api-base-url';
import { StockApi, StockQuery } from './stock.api';

const API = 'http://api.test';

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
      .availability({ organizationId: 1, warehouseId: 2, itemId: null, groupBy: ['LOT'] })
      .subscribe();

    http.expectOne(`${API}/api/inventory/stock?organizationId=1&warehouseId=2`).flush([]);
    http.verify();
  });

  it('asks for turnovers of a period and leaves out filters that are not set', () => {
    const { api, http } = setUp();

    api
      .turnovers(
        { start: '2026-11-01', end: '2026-11-30' },
        { organizationId: null, warehouseId: 3, itemId: null, groupBy: ['ITEM'] },
      )
      .subscribe();

    http
      .expectOne(
        `${API}/api/inventory/reports/turnovers?from=2026-11-01&to=2026-11-30&warehouseId=3&groupBy=ITEM`,
      )
      .flush({ lines: [] });
    http.verify();
  });
});
