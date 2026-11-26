import { inject } from '@angular/core';
import { API_BASE_URL } from './api-base-url';

/** Returns a builder that prefixes API paths with the configured backend origin. */
export function injectApiUrl(): (path: string) => string {
  const baseUrl = inject(API_BASE_URL);
  return (path) => `${baseUrl}${path}`;
}
