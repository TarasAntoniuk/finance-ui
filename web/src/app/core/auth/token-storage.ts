import { Injectable } from '@angular/core';

const ACCESS_TOKEN_KEY = 'accessToken';
const LEGACY_REFRESH_TOKEN_KEY = 'refreshToken';

/**
 * Persists the access token across reloads. Storage can be unavailable (private mode,
 * blocked site data); the session then lives in memory only, so failures are swallowed.
 */
@Injectable({ providedIn: 'root' })
export class TokenStorage {
  read(): string | null {
    try {
      return localStorage.getItem(ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  write(token: string): void {
    try {
      localStorage.setItem(ACCESS_TOKEN_KEY, token);
      localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
    } catch {
      return;
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
    } catch {
      return;
    }
  }
}
