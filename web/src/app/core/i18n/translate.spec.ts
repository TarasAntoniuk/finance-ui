import { TranslationKey, translate, translateTo } from './translate';
import { en } from './translations/en';
import { uk } from './translations/uk';

function keysOf(tree: object, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : keysOf(value as object, `${prefix}${key}.`),
  );
}

describe('translate', () => {
  it('reads nested keys in the requested language', () => {
    expect(translateTo('uk', 'nav.salesInvoices')).toBe('Рахунки покупцям');
    expect(translateTo('en', 'nav.salesInvoices')).toBe('Sales invoices');
  });

  it('fills placeholders and leaves unknown ones as they are', () => {
    expect(translateTo('uk', 'paginator.range', { start: 1, end: 10, length: 42 })).toBe(
      '1 – 10 з 42',
    );
    expect(translateTo('en', 'paginator.emptyRange')).toBe('0 of {{length}}');
  });

  it('uses the browser language in tests, which is English', () => {
    expect(translate('common.cancel')).toBe('Cancel');
  });

  it('returns the key when a text is missing', () => {
    expect(translateTo('en', 'nav.unknown' as TranslationKey)).toBe('nav.unknown');
  });

  it('translates every English text into Ukrainian', () => {
    expect(keysOf(uk)).toEqual(keysOf(en));
    expect(keysOf(uk).filter((key) => !translateTo('uk', key as TranslationKey).trim())).toEqual(
      [],
    );
  });
});
