import { SESSION_EXPIRED_MESSAGE } from './auth-paths';

export class SessionExpiredError extends Error {
  constructor() {
    super(SESSION_EXPIRED_MESSAGE);
    this.name = 'SessionExpiredError';
  }
}
