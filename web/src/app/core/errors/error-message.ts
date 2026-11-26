import { readApiError } from '../api/api-error';
import { SessionExpiredError } from '../auth/session-expired-error';

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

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
  return body.message ?? FALLBACK_MESSAGE;
}
