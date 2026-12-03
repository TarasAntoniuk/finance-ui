import { TranslationKey, translate, translatePluralTo, translateTo } from './translate';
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

  it('picks the Ukrainian plural form for the count', () => {
    const waiting = (count: number) => translatePluralTo('uk', 'dashboard.draftsWaiting', count);

    expect(waiting(1)).toBe('1 документ чекає на проведення');
    expect(waiting(3)).toBe('3 документи чекають на проведення');
    expect(waiting(5)).toBe('5 документів чекають на проведення');
    expect(waiting(21)).toBe('21 документ чекає на проведення');
  });

  it('uses one and other forms in English', () => {
    expect(translatePluralTo('en', 'dashboard.draftsWaiting', 1)).toBe(
      '1 document is waiting to be posted',
    );
    expect(translatePluralTo('en', 'dashboard.lastMonths', 6, { currency: 'EUR' })).toBe(
      'Last 6 months, EUR',
    );
  });
});
