import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize, firstValueFrom, map, shareReplay, tap } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { translate } from '../i18n/translate';
import { readApiError } from '../api/api-error';
import { decodeAccessToken } from './access-token';
import { AuthPath, LOGIN_ROUTE, SESSION_EXPIRED_REASON } from './auth-paths';
import { TokenStorage } from './token-storage';

const EXPIRY_THRESHOLD_MS = 60_000;
const NETWORK_ERROR_STATUS = 0;
const NETWORK_ERROR_MESSAGE = translate('errors.network');
const INCLUDE_COOKIES = { credentials: 'include' } as const;

interface AccessTokenResponse {
  readonly accessToken: string;
}

export type AuthResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string; readonly fieldErrors: Record<string, string> };

type StatusMessages = Readonly<Record<number, string>>;

const LOGIN_MESSAGES: StatusMessages = {
  401: translate('auth.invalidCredentials'),
  403: translate('auth.accountDisabled'),
};
const REGISTER_MESSAGES: StatusMessages = { 409: translate('auth.emailTaken') };
const GOOGLE_MESSAGES: StatusMessages = { 403: translate('auth.accountDisabled') };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly storage = inject(TokenStorage);
  private readonly accessToken = signal<string | null>(this.storage.read());
  private refreshInFlight: Observable<string> | null = null;

  readonly currentUser = computed(() => {
    const token = this.accessToken();
    return token ? decodeAccessToken(token) : null;
  });
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly canWrite = computed(() => {
    const role = this.currentUser()?.role;
    return role === 'USER' || role === 'ADMIN';
  });
  readonly isAdmin = computed(() => this.currentUser()?.role === 'ADMIN');

  token(): string | null {
    return this.accessToken();
  }

  isTokenExpiringSoon(now = Date.now()): boolean {
    const user = this.currentUser();
    return !user || now > user.expiresAt - EXPIRY_THRESHOLD_MS;
  }

  isTokenExpired(now = Date.now()): boolean {
    const user = this.currentUser();
    return !user || now >= user.expiresAt;
  }

  login(email: string, password: string): Promise<AuthResult> {
    return this.authenticate(
      AuthPath.login,
      { email, password },
      LOGIN_MESSAGES,
      translate('auth.loginFailed'),
    );
  }

  register(email: string, password: string): Promise<AuthResult> {
    return this.authenticate(
      AuthPath.register,
      { email, password },
      REGISTER_MESSAGES,
      translate('auth.registrationFailed'),
    );
  }

  loginWithGoogle(idToken: string): Promise<AuthResult> {
    return this.authenticate(
      AuthPath.google,
      { idToken },
      GOOGLE_MESSAGES,
      translate('auth.googleFailed'),
    );
  }

  /** Renews the access token from the HttpOnly cookie; concurrent callers share one request. */
  refresh(): Observable<string> {
    this.refreshInFlight ??= this.http
      .post<AccessTokenResponse>(this.url(AuthPath.refresh), null, INCLUDE_COOKIES)
      .pipe(
        map((response) => response.accessToken),
        tap({
          next: (token) => this.saveToken(token),
          error: () => this.clearToken(),
        }),
        finalize(() => (this.refreshInFlight = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.refreshInFlight;
  }

  async logout(): Promise<void> {
    const token = this.accessToken();
    this.clearToken();
    if (token) {
      const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
      await firstValueFrom(
        this.http.post(this.url(AuthPath.logout), null, { ...INCLUDE_COOKIES, headers }),
      ).catch(() => undefined);
    }
    await this.router.navigateByUrl(LOGIN_ROUTE);
  }

  endSession(): void {
    this.clearToken();
    void this.router.navigate([LOGIN_ROUTE], { queryParams: { reason: SESSION_EXPIRED_REASON } });
  }

  private async authenticate(
    path: string,
    body: object,
    messages: StatusMessages,
    fallback: string,
  ): Promise<AuthResult> {
    try {
      const response = await firstValueFrom(
        this.http.post<AccessTokenResponse>(this.url(path), body, INCLUDE_COOKIES),
      );
      this.saveToken(response.accessToken);
      return { ok: true };
    } catch (error) {
      return toFailure(error, messages, fallback);
    }
  }

  private saveToken(token: string): void {
    this.storage.write(token);
    this.accessToken.set(token);
  }

  private clearToken(): void {
    this.storage.clear();
    this.accessToken.set(null);
  }

  private url(path: string): string {
    return `${this.apiBaseUrl}${path}`;
  }
}

function toFailure(error: unknown, messages: StatusMessages, fallback: string): AuthResult {
  const status = error instanceof HttpErrorResponse ? error.status : NETWORK_ERROR_STATUS;
  if (status === NETWORK_ERROR_STATUS) {
    return { ok: false, message: NETWORK_ERROR_MESSAGE, fieldErrors: {} };
  }
  const body = readApiError(error);
  const fieldErrors = Object.fromEntries(
    (body.validationErrors ?? []).map((item) => [item.field, item.message]),
  );
  return { ok: false, message: messages[status] ?? body.message ?? fallback, fieldErrors };
}
