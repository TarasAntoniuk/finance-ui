import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../api/api-base-url';
import { forbiddenInterceptor } from './forbidden.interceptor';
import { Notifier } from './notifier';

const API = 'http://api.test';
const FORBIDDEN = { status: 403, statusText: 'Forbidden' };

describe('forbiddenInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  const notifier = { error: vi.fn() };

  beforeEach(() => {
    notifier.error.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([forbiddenInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: Notifier, useValue: notifier },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  it('shows the backend message on 403 and still fails the call', () => {
    let failed = false;
    http.get(`${API}/api/organizations/2`).subscribe({ error: () => (failed = true) });

    backend
      .expectOne(`${API}/api/organizations/2`)
      .flush({ message: 'Other organization' }, FORBIDDEN);

    expect(notifier.error).toHaveBeenCalledWith('Other organization');
    expect(failed).toBe(true);
  });

  it('falls back to a generic message', () => {
    http.delete(`${API}/api/banks/1`).subscribe({ error: () => undefined });

    backend.expectOne(`${API}/api/banks/1`).flush(null, FORBIDDEN);

    expect(notifier.error).toHaveBeenCalledWith(
      'You do not have permission to perform this action',
    );
  });

  it('stays silent for auth endpoints, where 403 means a disabled account', () => {
    http.post(`${API}/api/auth/login`, {}).subscribe({ error: () => undefined });

    backend.expectOne(`${API}/api/auth/login`).flush(null, FORBIDDEN);

    expect(notifier.error).not.toHaveBeenCalled();
  });
});
