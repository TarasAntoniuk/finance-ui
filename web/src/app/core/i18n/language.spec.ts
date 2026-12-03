import { resolveLanguage } from './language';

describe('resolveLanguage', () => {
  it('keeps a saved choice over the browser preference', () => {
    expect(resolveLanguage('uk', ['en-US'])).toBe('uk');
  });

  it('takes the first supported browser language when nothing is saved', () => {
    expect(resolveLanguage(null, ['de-DE', 'uk-UA', 'en'])).toBe('uk');
  });

  it('ignores an unsupported saved value', () => {
    expect(resolveLanguage('fr', ['uk'])).toBe('uk');
  });

  it('falls back to English', () => {
    expect(resolveLanguage(null, ['de-DE'])).toBe('en');
  });
});
