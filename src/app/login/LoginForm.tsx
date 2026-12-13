'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useT } from '@/i18n/client';
import { login } from './actions';

export function LoginForm() {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const res = await login(fd);
          if (res.ok) { router.replace('/dashboard'); router.refresh(); }
          else { setErrors(res.fieldErrors ?? {}); toast.error(t(`error.${res.error}`)); }
        });
      }}
    >
      <div>
        <label className="label" htmlFor="email">{t('auth.email')}</label>
        <input id="email" name="email" type="email" autoComplete="username" className="input" placeholder="name@ada.edu.tr" />
        {errors.email && <p className="mt-1 text-xs font-medium text-red-600">{t(errors.email)}</p>}
      </div>
      <div>
        <label className="label" htmlFor="password">{t('auth.password')}</label>
        <input id="password" name="password" type="password" autoComplete="current-password" className="input" />
        {errors.password && <p className="mt-1 text-xs font-medium text-red-600">{t(errors.password)}</p>}
      </div>
      <button type="submit" className="btn-primary w-full" disabled={pending}>{pending ? t('auth.signingIn') : t('auth.signIn')}</button>
    </form>
  );
}
