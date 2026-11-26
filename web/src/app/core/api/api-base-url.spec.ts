import { LOCAL_API_URL, PRODUCTION_API_URL, resolveApiBaseUrl } from './api-base-url';

describe('resolveApiBaseUrl', () => {
  it.each(['localhost', '127.0.0.1'])('uses the local backend on %s', (hostname) => {
    expect(resolveApiBaseUrl(hostname)).toBe(LOCAL_API_URL);
  });

  it('uses the production backend on any other host', () => {
    expect(resolveApiBaseUrl('finance.tarasantoniuk.com')).toBe(PRODUCTION_API_URL);
  });
});
