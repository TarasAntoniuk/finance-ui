import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { UsersApi } from './users.api';

const API = 'http://api.test';

describe('UsersApi', () => {
  let api: UsersApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(UsersApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends the new role as a query parameter', () => {
    api.changeRole(52, 'USER').subscribe();

    const request = http.expectOne(`${API}/api/admin/users/52/role?role=USER`);
    expect(request.request.method).toBe('PATCH');
    request.flush({});
  });

  it('sends the status as a query parameter', () => {
    api.changeStatus(52, false).subscribe();

    http.expectOne(`${API}/api/admin/users/52/status?active=false`).flush({});
  });
});
