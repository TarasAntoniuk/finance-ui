import { Pipe, PipeTransform } from '@angular/core';
import { ACTIVE_LANGUAGE, Language } from './language';
import { en, Translations } from './translations/en';
import { uk } from './translations/uk';

type KeyPaths<T> = {
  [Key in keyof T & string]: T[Key] extends string ? Key : `${Key}.${KeyPaths<T[Key]>}`;
}[keyof T & string];

/** Dotted path to a text, checked against the English translations: `nav.dashboard`. */
export type TranslationKey = KeyPaths<Translations>;

export type TranslationParams = Readonly<Record<string, string | number>>;

const TRANSLATIONS: Readonly<Record<Language, Translations>> = { en, uk };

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
