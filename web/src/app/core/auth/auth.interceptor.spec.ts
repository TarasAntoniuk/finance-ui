import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { SessionExpiredError } from './session-expired-error';

const API = 'http://api.test';
const UNAUTHORIZED = { status: 401, statusText: 'Unauthorized' };

class FakeAuth {
  current: string | null = 'old-token';
  expiringSoon = false;
  refreshResult: Observable<string> = of('new-token');
  readonly endSession = vi.fn();
  readonly refresh = vi.fn(() => {
    this.current = 'new-token';
    return this.refreshResult;
  });

  token(): string | null {
    return this.current;
  }

  isAuthenticated(): boolean {
    return this.current !== null;
  }

  isTokenExpiringSoon(): boolean {
    return this.expiringSoon;
  }
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: FakeAuth;

  beforeEach(() => {
    auth = new FakeAuth();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('attaches the bearer token to API calls', () => {
    http.get(`${API}/api/currencies`).subscribe();

    const request = backend.expectOne(`${API}/api/currencies`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer old-token');
    request.flush([]);
  });

  it('leaves auth endpoints and foreign hosts untouched', () => {
    http.post(`${API}/api/auth/login`, {}).subscribe();
    http.get('https://elsewhere.test/data').subscribe();

    expect(backend.expectOne(`${API}/api/auth/login`).request.headers.has('Authorization')).toBe(
      false,
    );
    expect(
      backend.expectOne('https://elsewhere.test/data').request.headers.has('Authorization'),
    ).toBe(false);
  });

  it('renews a token that is about to expire before sending', () => {
    auth.expiringSoon = true;

    http.get(`${API}/api/currencies`).subscribe();

    expect(auth.refresh).toHaveBeenCalledOnce();
    const request = backend.expectOne(`${API}/api/currencies`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer new-token');
    request.flush([]);
  });

  it('refreshes and retries once after a 401', () => {
    let body: unknown;
    http.get(`${API}/api/currencies`).subscribe((value) => (body = value));

    backend.expectOne(`${API}/api/currencies`).flush(null, UNAUTHORIZED);
    const retry = backend.expectOne(`${API}/api/currencies`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new-token');
    retry.flush(['EUR']);

    expect(body).toEqual(['EUR']);
  });

  it('ends the session when the retry is rejected again', () => {
    let failure: unknown;
    http.get(`${API}/api/currencies`).subscribe({ error: (error: unknown) => (failure = error) });

    backend.expectOne(`${API}/api/currencies`).flush(null, UNAUTHORIZED);
    backend.expectOne(`${API}/api/currencies`).flush(null, UNAUTHORIZED);

    expect(auth.endSession).toHaveBeenCalledOnce();
    expect(failure).toBeInstanceOf(SessionExpiredError);
  });

  it('ends the session when the refresh itself fails', () => {
    auth.refreshResult = throwError(() => new Error('refresh rejected'));
    let failure: unknown;
    http.get(`${API}/api/currencies`).subscribe({ error: (error: unknown) => (failure = error) });

    backend.expectOne(`${API}/api/currencies`).flush(null, UNAUTHORIZED);

    expect(auth.endSession).toHaveBeenCalledOnce();
    expect(failure).toBeInstanceOf(SessionExpiredError);
  });

  it('passes other errors through without refreshing', () => {
    let status = 0;
    http.get(`${API}/api/currencies`).subscribe({
      error: (error: { status: number }) => (status = error.status),
    });

    backend
      .expectOne(`${API}/api/currencies`)
      .flush(null, { status: 500, statusText: 'Server Error' });

    expect(status).toBe(500);
    expect(auth.refresh).not.toHaveBeenCalled();
  });
});
