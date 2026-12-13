import type { Locale } from '@/i18n/dictionaries';

const TAG: Record<Locale, string> = { en: 'en-US', tr: 'tr-TR' };
const TZ = 'Europe/Istanbul';

export const fmtNumber = (locale: Locale, n: number | null | undefined) =>
  new Intl.NumberFormat(TAG[locale]).format(Number(n ?? 0));

/** Campus currency is Turkish Lira; digit grouping / symbol position follow the UI language. */
export const fmtCurrency = (locale: Locale, n: number | null | undefined) =>
  new Intl.NumberFormat(TAG[locale], { style: 'currency', currency: 'TRY' }).format(Number(n ?? 0));

export const fmtDate = (locale: Locale, d: string | Date | null | undefined) =>
  d ? new Intl.DateTimeFormat(TAG[locale], { dateStyle: 'medium', timeZone: TZ }).format(new Date(d)) : '—';

export const fmtDateTime = (locale: Locale, d: string | Date | null | undefined) =>
  d ? new Intl.DateTimeFormat(TAG[locale], { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }).format(new Date(d)) : '—';

export const signed = (locale: Locale, n: number) => (n > 0 ? '+' : '') + fmtNumber(locale, n);
