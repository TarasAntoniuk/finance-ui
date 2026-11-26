import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { BankAccountsApi } from './bank-accounts.api';

const API = 'http://api.test';

describe('BankAccountsApi', () => {
  let api: BankAccountsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(BankAccountsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it.each([
    ['status', '/api/bank-accounts/4/status/CLOSED', () => api.changeStatus(4, 'CLOSED')],
    ['set default', '/api/bank-accounts/4/set-default', () => api.setDefault(4)],
    ['unset default', '/api/bank-accounts/4/unset-default', () => api.unsetDefault(4)],
  ] as const)('%s uses PATCH %s', (_name, path, call) => {
    (call() as Observable<unknown>).subscribe();

    const request = http.expectOne(`${API}${path}`);
    expect(request.request.method).toBe('PATCH');
    request.flush({});
  });
});
