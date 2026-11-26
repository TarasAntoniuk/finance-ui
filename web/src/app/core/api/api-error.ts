import { HttpErrorResponse } from '@angular/common/http';

export interface ValidationError {
  readonly field: string;
  readonly message: string;
}

export interface ApiErrorBody {
  readonly status?: number;
  readonly message?: string;
  readonly validationErrors?: readonly ValidationError[];
}

export function readApiError(error: unknown): ApiErrorBody {
  if (error instanceof HttpErrorResponse && isApiErrorBody(error.error)) {
    return error.error;
  }
  return {};
}

function isApiErrorBody(body: unknown): body is ApiErrorBody {
  return typeof body === 'object' && body !== null;
}
