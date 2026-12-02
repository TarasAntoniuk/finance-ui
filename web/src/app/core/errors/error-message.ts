import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { readApiError } from '../api/api-error';
import { SessionExpiredError } from '../auth/session-expired-error';

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

/** Used only when the server sent no message, e.g. a proxy answered instead of the API. */
const STATUS_FALLBACKS: Readonly<Partial<Record<number, string>>> = {
  [HttpStatusCode.BadRequest]: 'The server rejected these values. Check them and try again.',
  [HttpStatusCode.Conflict]:
    'This conflicts with existing records, such as a duplicate or documents settled against this one.',
  [HttpStatusCode.UnprocessableEntity]: 'This would make an account balance negative.',
};

/** Text for a failed API call, or null when the user was already told (expired session). */
export function errorMessage(error: unknown): string | null {
  if (error instanceof SessionExpiredError) {
    return null;
  }
  const body = readApiError(error);
  const details = (body.validationErrors ?? []).map((item) => `${item.field}: ${item.message}`);
  if (details.length > 0) {
    return details.join('; ');
  }
  return body.message || statusFallback(error);
}

function statusFallback(error: unknown): string {
  const status = error instanceof HttpErrorResponse ? error.status : undefined;
  return (status !== undefined && STATUS_FALLBACKS[status]) || FALLBACK_MESSAGE;
}
