import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { AUTH_PATH_PREFIX } from '../auth/auth-paths';

export function isApiRequest(url: string, apiBaseUrl: string): boolean {
  return url.startsWith(apiBaseUrl);
}

export function isAuthRequest(url: string, apiBaseUrl: string): boolean {
  return url.startsWith(`${apiBaseUrl}${AUTH_PATH_PREFIX}`);
}

export function hasStatus(error: unknown, status: HttpStatusCode): error is HttpErrorResponse {
  return error instanceof HttpErrorResponse && error.status === status;
}
