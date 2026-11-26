import { UserRole } from '../app/core/auth/current-user';

const SECONDS_PER_MINUTE = 60;
const MILLIS_PER_SECOND = 1000;

export interface TokenOptions {
  readonly role?: UserRole;
  readonly email?: string;
  readonly orgId?: number;
  readonly expiresInMinutes?: number;
}

/** Builds an unsigned JWT with the claims the backend issues; the client never verifies signatures. */
export function createAccessToken(options: TokenOptions = {}): string {
  const nowSeconds = Math.floor(Date.now() / MILLIS_PER_SECOND);
  const claims = {
    sub: '2',
    email: options.email ?? 'admin@example.com',
    role: options.role ?? 'ADMIN',
    orgId: options.orgId ?? 1,
    exp: nowSeconds + (options.expiresInMinutes ?? 15) * SECONDS_PER_MINUTE,
  };
  return `${encode({ alg: 'HS256' })}.${encode(claims)}.signature`;
}

function encode(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
