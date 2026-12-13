import { en } from './en';
import { tr } from './tr';

export const LOCALES = ['en', 'tr'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE = 'lang';

export type TranslationKey = keyof typeof en;
export type Dictionary = Record<TranslationKey, string>;
export const dictionaries: Record<Locale, Dictionary> = { en, tr };

export type TFunction = (key: TranslationKey | (string & {}), vars?: Record<string, string | number>) => string;

export function makeT(dict: Dictionary): TFunction {
  return (key, vars) => {
    let text = (dict as Record<string, string>)[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
    return text;
  };
}

export function isLocale(v: unknown): v is Locale {
  return v === 'en' || v === 'tr';
}
