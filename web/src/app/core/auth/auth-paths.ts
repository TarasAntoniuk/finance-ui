import { translate } from '../i18n/translate';

export const AUTH_PATH_PREFIX = '/api/auth/';

export const AuthPath = {
  login: `${AUTH_PATH_PREFIX}login`,
  register: `${AUTH_PATH_PREFIX}register`,
  google: `${AUTH_PATH_PREFIX}google`,
  refresh: `${AUTH_PATH_PREFIX}refresh`,
  logout: `${AUTH_PATH_PREFIX}logout`,
} as const;

export const LOGIN_ROUTE = '/login';
export const SESSION_EXPIRED_REASON = 'session-expired';
export const SESSION_EXPIRED_MESSAGE = translate('auth.sessionExpired');
