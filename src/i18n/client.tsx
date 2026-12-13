'use client';
import { createContext, useContext, useMemo } from 'react';
import { makeT, type Dictionary, type Locale, type TFunction } from './dictionaries';

type Ctx = { locale: Locale; t: TFunction };
const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ locale, dictionary, children }: { locale: Locale; dictionary: Dictionary; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, t: makeT(dictionary) }), [locale, dictionary]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('I18nProvider missing');
  return ctx;
}
export const useT = () => useI18n().t;
