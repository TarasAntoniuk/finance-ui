import { CurrentUser, USER_ROLES, UserRole } from './current-user';

const MILLIS_PER_SECOND = 1000;
const BASE64_BLOCK = 4;

interface AccessTokenClaims {
  readonly sub?: string;
  readonly email?: string;
  readonly role?: string;
  readonly orgId?: number;
  readonly exp?: number;
}

export function decodeAccessToken(token: string): CurrentUser | null {
  const claims = readClaims(token);
  if (!claims?.sub || !claims.exp || !isUserRole(claims.role)) {
    return null;
  }
  return {
    id: claims.sub,
    email: claims.email ?? '',
    role: claims.role,
    organizationId: claims.orgId ?? null,
    expiresAt: claims.exp * MILLIS_PER_SECOND,
  };
}

function readClaims(token: string): AccessTokenClaims | null {
  const payload = token.split('.')[1];
  if (!payload) {
    return null;
  }
  try {
    const bytes = Uint8Array.from(atob(toBase64(payload)), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as AccessTokenClaims;
  } catch {
    return null;
  }
}

function toBase64(base64Url: string): string {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  return base64.padEnd(Math.ceil(base64.length / BASE64_BLOCK) * BASE64_BLOCK, '=');
}

function isUserRole(role: string | undefined): role is UserRole {
  return USER_ROLES.some((known) => known === role);
}
