import {
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpStatusCode,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, of, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { hasStatus, isApiRequest, isAuthRequest } from '../api/api-request';
import { AuthService } from './auth.service';
import { SessionExpiredError } from './session-expired-error';

/**
 * Attaches the access token to API calls, renews it shortly before expiry,
 * and retries once after a 401. A failed renewal ends the session.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const apiBaseUrl = inject(API_BASE_URL);
  const auth = inject(AuthService);
  if (!isApiRequest(request.url, apiBaseUrl) || isAuthRequest(request.url, apiBaseUrl)) {
    return next(request);
  }
  return freshToken(auth).pipe(
    switchMap((token) => next(withBearer(request, token))),
    catchError((error: unknown) =>
      hasStatus(error, HttpStatusCode.Unauthorized)
        ? retryAfterRefresh(request, next, auth)
        : throwError(() => error),
    ),
  );
};

function freshToken(auth: AuthService): Observable<string | null> {
  if (!auth.isAuthenticated() || !auth.isTokenExpiringSoon()) {
    return of(auth.token());
  }
  return auth.refresh().pipe(catchError(() => endSession(auth)));
}

function retryAfterRefresh(
  request: HttpRequest<unknown>,
  next: HttpHandlerFn,
  auth: AuthService,
): Observable<HttpEvent<unknown>> {
  return auth.refresh().pipe(
    catchError(() => endSession(auth)),
    switchMap((token) => next(withBearer(request, token))),
    catchError((error: unknown) =>
      hasStatus(error, HttpStatusCode.Unauthorized) ? endSession(auth) : throwError(() => error),
    ),
  );
}

function withBearer(request: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;
}

function endSession(auth: AuthService): Observable<never> {
  auth.endSession();
  return throwError(() => new SessionExpiredError());
}
