import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { readApiError } from '../api/api-error';
import { SessionExpiredError } from '../auth/session-expired-error';
import { TranslationKey, translate } from '../i18n/translate';

const FALLBACK_MESSAGE: TranslationKey = 'errors.fallback';

/** Used only when the server sent no message, e.g. a proxy answered instead of the API. */
const STATUS_FALLBACKS: Readonly<Partial<Record<number, TranslationKey>>> = {
  [HttpStatusCode.BadRequest]: 'errors.badRequest',
  [HttpStatusCode.Conflict]: 'errors.conflict',
  [HttpStatusCode.UnprocessableEntity]: 'errors.negativeBalance',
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
  return translate((status !== undefined && STATUS_FALLBACKS[status]) || FALLBACK_MESSAGE);
}
