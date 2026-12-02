import { HttpErrorResponse } from '@angular/common/http';
import { SessionExpiredError } from '../auth/session-expired-error';
import { errorMessage } from './error-message';

function httpError(status: number, error: unknown): HttpErrorResponse {
  return new HttpErrorResponse({ status, error });
}

describe('errorMessage', () => {
  it('stays silent for an expired session, which already redirected', () => {
    expect(errorMessage(new SessionExpiredError())).toBeNull();
  });

  it('lists validation errors', () => {
    const error = httpError(400, {
      message: 'Validation failed',
      validationErrors: [{ field: 'amount', message: 'must be positive' }],
    });

    expect(errorMessage(error)).toBe('amount: must be positive');
  });

  it('uses the backend message', () => {
    expect(errorMessage(httpError(409, { message: 'Insufficient balance' }))).toBe(
      'Insufficient balance',
    );
  });

  it('falls back to a generic message', () => {
    expect(errorMessage(new Error('boom'))).toContain('Something went wrong');
  });
});
