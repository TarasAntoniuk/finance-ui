import { DOCUMENT, InjectionToken, inject } from '@angular/core';

const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1'];

export const LOCAL_API_URL = 'http://localhost:8080';
export const PRODUCTION_API_URL = 'https://api.tarasantoniuk.com';

export function resolveApiBaseUrl(hostname: string): string {
  return LOCAL_HOSTNAMES.includes(hostname) ? LOCAL_API_URL : PRODUCTION_API_URL;
}

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => resolveApiBaseUrl(inject(DOCUMENT).location.hostname),
});
