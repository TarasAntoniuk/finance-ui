import { Pipe, PipeTransform } from '@angular/core';
import { ACTIVE_LANGUAGE, Language, localeOf } from './language';
import { en, Translations } from './translations/en';
import { uk } from './translations/uk';

type KeyPaths<T> = {
  [Key in keyof T & string]: T[Key] extends string ? Key : `${Key}.${KeyPaths<T[Key]>}`;
}[keyof T & string];

/** Dotted path to a text, checked against the English translations: `nav.dashboard`. */
export type TranslationKey = KeyPaths<Translations>;

/** A group of texts with `one`, `few`, `many` and `other` forms: `dashboard.draftsWaiting`. */
export type PluralKey = {
  [Key in TranslationKey]: Key extends `${infer Group}.other` ? Group : never;
}[TranslationKey];

export type TranslationParams = Readonly<Record<string, string | number>>;

const TRANSLATIONS: Readonly<Record<Language, Translations>> = { en, uk };

type PluralForm = 'one' | 'few' | 'many' | 'other';

const PLACEHOLDER = /\{\{\s*(\w+)\s*\}\}/g;

export function translateTo(
  language: Language,
  key: TranslationKey,
  params: TranslationParams = {},
): string {
  const text = lookup(TRANSLATIONS[language], key);
  return text.replace(PLACEHOLDER, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

/** Text in the active language, with `{{name}}` placeholders filled from `params`. */
export function translate(key: TranslationKey, params?: TranslationParams): string {
  return translateTo(ACTIVE_LANGUAGE, key, params);
}

export function translatePluralTo(
  language: Language,
  key: PluralKey,
  count: number,
  params: TranslationParams = {},
): string {
  const form = new Intl.PluralRules(localeOf(language)).select(count);
  const formKey = (form === 'zero' || form === 'two' ? 'other' : form) as PluralForm;
  return translateTo(language, `${key}.${formKey}` as TranslationKey, { count, ...params });
}

/** The form of `key` that suits `count`, with `{{count}}` filled in. */
export function translatePlural(key: PluralKey, count: number, params?: TranslationParams): string {
  return translatePluralTo(ACTIVE_LANGUAGE, key, count, params);
}

function lookup(translations: Translations, key: TranslationKey): string {
  const value = key
    .split('.')
    .reduce<unknown>(
      (node, part) => (node as Readonly<Record<string, unknown>> | undefined)?.[part],
      translations,
    );
  return typeof value === 'string' ? value : key;
}

@Pipe({ name: 'translate' })
export class TranslatePipe implements PipeTransform {
  transform(key: TranslationKey, params?: TranslationParams): string {
    return translate(key, params);
  }
}
