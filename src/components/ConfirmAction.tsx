'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useT } from '@/i18n/client';
import type { ActionResult } from '@/lib/actions';

/** Button + confirmation dialog that runs a server action and reports the result with a toast. */
export function ConfirmAction({ label, title, message, action, variant = 'secondary', successKey = 'toast.done', redirectTo, small }: {
  label: string; title: string; message: string; action: () => Promise<ActionResult>;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; successKey?: string; redirectTo?: string; small?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  function run() {
    start(async () => {
      const res = await action();
      if (res.ok) {
        toast.success(t(successKey));
        setOpen(false);
        if (redirectTo) router.push(redirectTo); else router.refresh();
      } else {
        toast.error(t(`error.${res.error}`));
        setOpen(false);
      }
    });
  }
  return (
    <>
      <button type="button" className={`btn-${variant} ${small ? '!px-2.5 !py-1 text-xs' : ''}`} onClick={() => setOpen(true)}>{label}</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="alertdialog" aria-modal="true" aria-label={title}>
          <div className="card w-full max-w-md p-5">
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setOpen(false)} disabled={pending}>{t('common.cancel')}</button>
              <button type="button" className={variant === 'danger' ? 'btn-danger' : 'btn-primary'} onClick={run} disabled={pending}>{pending ? t('common.working') : t('common.confirm')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
