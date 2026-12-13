'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Languages } from 'lucide-react';
import clsx from 'clsx';
import { setLocale } from '@/app/actions/locale';
import { useI18n } from '@/i18n/client';

/** Switches language by setting a cookie and re-rendering; the session and any form state stay intact. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className={clsx('inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white p-0.5', className)} role="group" aria-label={t('common.language')}>
      <Languages className="ml-1.5 h-4 w-4 text-slate-400" />
      {(['en', 'tr'] as const).map((l) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          aria-pressed={locale === l}
          onClick={() => start(async () => { await setLocale(l); router.refresh(); })}
          className={clsx('rounded-md px-2.5 py-1 text-xs font-semibold transition', locale === l ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100')}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
