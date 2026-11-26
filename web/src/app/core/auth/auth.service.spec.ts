import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { createAccessToken } from '../../../testing/access-token';
import { API_BASE_URL } from '../api/api-base-url';
import { AuthService } from './auth.service';

const API = 'http://api.test';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let router: { navigate: ReturnType<typeof vi.fn>; navigateByUrl: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    localStorage.clear();
    router = { navigate: vi.fn(), navigateByUrl: vi.fn().mockResolvedValue(true) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: Router, useValue: router },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('stores the access token and exposes the user after login', async () => {
    const token = createAccessToken({ role: 'USER' });
    const result = service.login('user@example.com', 'secret');

    const request = http.expectOne(`${API}/api/auth/login`);
    expect(request.request.credentials).toBe('include');
    expect(request.request.body).toEqual({ email: 'user@example.com', password: 'secret' });
    request.flush({ accessToken: token });

    expect(await result).toEqual({ ok: true });
    expect(service.currentUser()?.role).toBe('USER');
    expect(service.canWrite()).toBe(true);
    expect(service.isAdmin()).toBe(false);
    expect(localStorage.getItem('accessToken')).toBe(token);
  });

  it('reports invalid credentials on 401', async () => {
    const result = service.login('user@example.com', 'wrong');

    http
      .expectOne(`${API}/api/auth/login`)
      .flush({ message: 'Bad credentials' }, { status: 401, statusText: 'Unauthorized' });

    expect(await result).toMatchObject({ ok: false, message: 'Invalid email or password' });
    expect(service.isAuthenticated()).toBe(false);
  });

  it('maps backend validation errors to fields on register', async () => {
    const result = service.register('bad', 'x');

    http
      .expectOne(`${API}/api/auth/register`)
      .flush(
        {
          message: 'Validation failed',
          validationErrors: [{ field: 'email', message: 'invalid' }],
        },
        { status: 400, statusText: 'Bad Request' },
      );

    expect(await result).toEqual({
      ok: false,
      message: 'Validation failed',
      fieldErrors: { email: 'invalid' },
    });
  });

  it('reports a network failure', async () => {
    const result = service.loginWithGoogle('id-token');

    http.expectOne(`${API}/api/auth/google`).error(new ProgressEvent('error'));

    expect(await result).toMatchObject({ ok: false, message: expect.stringContaining('Network') });
  });

  it('shares one refresh request between concurrent callers', () => {
    const token = createAccessToken();
    const received: string[] = [];

    service.refresh().subscribe((value) => received.push(value));
    service.refresh().subscribe((value) => received.push(value));

    const request = http.expectOne(`${API}/api/auth/refresh`);
    expect(request.request.credentials).toBe('include');
    expect(request.request.body).toBeNull();
    request.flush({ accessToken: token });

    expect(received).toEqual([token, token]);
    expect(service.token()).toBe(token);
  });

  it('clears the token when refresh is rejected', () => {
    localStorage.setItem('accessToken', createAccessToken({ expiresInMinutes: -1 }));
    const fresh = TestBed.runInInjectionContext(() => new AuthService());

    fresh.refresh().subscribe({ error: () => undefined });
    http
      .expectOne(`${API}/api/auth/refresh`)
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(fresh.isAuthenticated()).toBe(false);
  });

  it('clears the session locally and revokes it on the server at logout', async () => {
    const token = createAccessToken();
    localStorage.setItem('accessToken', token);
    const loggedIn = TestBed.runInInjectionContext(() => new AuthService());

    const done = loggedIn.logout();
    expect(loggedIn.isAuthenticated()).toBe(false);

    const request = http.expectOne(`${API}/api/auth/logout`);
    expect(request.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(request.request.credentials).toBe('include');
    request.flush(null, { status: 500, statusText: 'Server Error' });

    await done;
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('sends the user to login with a reason when the session ends', () => {
    service.endSession();

    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { reason: 'session-expired' },
    });
  });

  it('treats a token as expiring within a minute of its expiry', () => {
    localStorage.setItem('accessToken', createAccessToken({ expiresInMinutes: 0.5 }));
    const expiring = TestBed.runInInjectionContext(() => new AuthService());

    expect(expiring.isTokenExpiringSoon()).toBe(true);
    expect(expiring.isTokenExpired()).toBe(false);
  });
});
