'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Pencil, Plus, X } from 'lucide-react';
import { useT } from '@/i18n/client';
import type { ActionResult } from '@/lib/actions';

export type FieldDef = {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'textarea' | 'select' | 'email' | 'password';
  options?: { value: string; label: string }[];
  placeholder?: string;
  step?: string;
  min?: string;
  hint?: string;
  required?: boolean;
  colSpan?: 1 | 2;
};

export function FormDialog({ title, triggerLabel, icon = 'plus', variant = 'primary', fields, initial = {}, action, autoOpen = false }: {
  title: string;
  triggerLabel: string;
  icon?: 'plus' | 'edit';
  variant?: 'primary' | 'secondary' | 'ghost';
  fields: FieldDef[];
  initial?: Record<string, string | number | null | undefined>;
  action: (formData: FormData) => Promise<ActionResult>;
  autoOpen?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(autoOpen);
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const res = await action(fd);
      if (res.ok) {
        toast.success(t('toast.saved'));
        setOpen(false);
        setErrors({});
        router.refresh();
      } else {
        setErrors(res.fieldErrors ?? {});
        toast.error(t(`error.${res.error}`));
      }
    });
  }

  const Icon = icon === 'edit' ? Pencil : Plus;
  return (
    <>
      <button type="button" className={`btn-${variant}`} onClick={() => { setErrors({}); setOpen(true); }}>
        <Icon className="h-4 w-4" />
        {triggerLabel}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 sm:p-10" role="dialog" aria-modal="true" aria-label={title}>
          <div className="card w-full max-w-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <h2 className="text-base font-semibold text-slate-900">{title}</h2>
              <button type="button" className="btn-ghost !p-1.5" onClick={() => setOpen(false)} aria-label={t('common.close')}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submit} noValidate className="p-5">
              {initial.id != null && <input type="hidden" name="id" value={String(initial.id)} />}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {fields.map((f) => {
                  const err = errors[f.name];
                  const common = { id: `fd-${f.name}`, name: f.name, defaultValue: initial[f.name] ?? '', className: 'input', placeholder: f.placeholder };
                  return (
                    <div key={f.name} className={f.colSpan === 2 || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                      <label className="label" htmlFor={`fd-${f.name}`}>{f.label}{f.required && <span className="text-red-500"> *</span>}</label>
                      {f.type === 'textarea' ? <textarea {...common} rows={3} />
                        : f.type === 'select' ? (
                          <select {...common}>
                            {!f.required && <option value="">—</option>}
                            {f.required && !initial[f.name] && <option value="">{t('common.select')}</option>}
                            {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        ) : <input {...common} type={f.type ?? 'text'} step={f.step} min={f.min} />}
                      {f.hint && !err && <p className="mt-1 text-xs text-slate-400">{f.hint}</p>}
                      {err && <p className="mt-1 text-xs font-medium text-red-600">{t(err)}</p>}
                    </div>
                  );
                })}
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>{t('common.cancel')}</button>
                <button type="submit" className="btn-primary" disabled={pending}>{pending ? t('common.saving') : t('common.save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
