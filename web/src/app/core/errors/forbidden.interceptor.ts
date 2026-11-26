import { HttpInterceptorFn, HttpStatusCode } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { readApiError } from '../api/api-error';
import { hasStatus, isAuthRequest } from '../api/api-request';
import { Notifier } from './notifier';

export const FORBIDDEN_MESSAGE = 'You do not have permission to perform this action';

/** A 403 means the identity is valid but the role is not: tell the user, never redirect. */
export const forbiddenInterceptor: HttpInterceptorFn = (request, next) => {
  const apiBaseUrl = inject(API_BASE_URL);
  const notifier = inject(Notifier);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (hasStatus(error, HttpStatusCode.Forbidden) && !isAuthRequest(request.url, apiBaseUrl)) {
        notifier.error(readApiError(error).message ?? FORBIDDEN_MESSAGE);
      }
      return throwError(() => error);
    }),
  );
};
