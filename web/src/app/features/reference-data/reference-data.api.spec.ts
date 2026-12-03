import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../core/api/api-base-url';
import { ReferenceDataApi } from './reference-data.api';

const API = 'http://api.test';

describe('ReferenceDataApi', () => {
  it('reads active items for pickers', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    let names: string[] = [];

    TestBed.inject(ReferenceDataApi)
      .items()
      .subscribe((items) => (names = items.map((item) => item.name ?? '')));

    http
      .expectOne(`${API}/api/items?page=0&size=500&activeOnly=true`)
      .flush({ content: [{ id: 1, name: 'Consulting' }] });
    expect(names).toEqual(['Consulting']);
    http.verify();
  });

  it('reads active warehouses for pickers', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    let codes: string[] = [];

    TestBed.inject(ReferenceDataApi)
      .warehouses()
      .subscribe((warehouses) => (codes = warehouses.map((warehouse) => warehouse.code ?? '')));

    http
      .expectOne(`${API}/api/warehouses?page=0&size=500&activeOnly=true`)
      .flush({ content: [{ id: 1, code: 'MAIN' }] });
    expect(codes).toEqual(['MAIN']);
    http.verify();
  });

  it("reads a counterparty's active contracts of one type", () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    let numbers: string[] = [];

    TestBed.inject(ReferenceDataApi)
      .contracts(7, 'SUPPLIER')
      .subscribe((contracts) => (numbers = contracts.map((contract) => contract.number ?? '')));

    http
      .expectOne(
        `${API}/api/contracts?page=0&size=500&counterpartyId=7&type=SUPPLIER&activeOnly=true`,
      )
      .flush({ content: [{ id: 3, number: 'MAIN' }] });
    expect(numbers).toEqual(['MAIN']);
    http.verify();
  });
});
