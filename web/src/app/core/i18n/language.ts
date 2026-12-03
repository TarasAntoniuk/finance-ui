export const LANGUAGES = ['en', 'uk'] as const;

export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'en';

export const LANGUAGE_STORAGE_KEY = 'language';

const LOCALES: Readonly<Record<Language, string>> = {
  en: 'en-US',
  uk: 'uk-UA',
};

export const isLanguage = (value: unknown): value is Language =>
  LANGUAGES.includes(value as Language);

/** The saved choice first, then the browser's preferred languages, then English. */
export function resolveLanguage(saved: string | null, preferred: readonly string[] = []): Language {
  if (isLanguage(saved)) {
    return saved;
  }
  return preferred.map((tag) => tag.split('-')[0]).find(isLanguage) ?? DEFAULT_LANGUAGE;
}

function readSavedLanguage(): string | null {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Fixed for the page's lifetime: switching languages saves the choice and reloads. */
export const ACTIVE_LANGUAGE: Language = resolveLanguage(
  readSavedLanguage(),
  typeof navigator === 'undefined' ? [] : navigator.languages,
);

export const localeOf = (language: Language): string => LOCALES[language];

/** BCP 47 locale for `Intl` formatting in the active language. */
export const activeLocale = (): string => localeOf(ACTIVE_LANGUAGE);
