import clsx from 'clsx';
import Link from 'next/link';
import { AlertTriangle, Inbox } from 'lucide-react';
import type { TFunction } from '@/i18n/dictionaries';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className }: { title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx('card', className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          {title && <h2 className="text-sm font-semibold text-slate-800">{title}</h2>}
          {actions}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

const TONES = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = 'slate', children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={clsx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', TONES[tone])}>{children}</span>;
}

const STATUS_TONE: Record<string, Tone> = {
  active: 'green', inactive: 'slate',
  IN_STOCK: 'green', LOW_STOCK: 'amber', OUT_OF_STOCK: 'red',
  DRAFT: 'slate', SENT: 'blue', PARTIALLY_RECEIVED: 'amber', RECEIVED: 'green', CANCELLED: 'red',
  RECEIPT: 'green', ISSUE: 'red', RETURN: 'blue', ADJUSTMENT: 'violet',
  APPROVED: 'green', FLAGGED: 'red', PENDING: 'amber',
};
const STATUS_PREFIX: Record<string, string> = {
  active: 'status', inactive: 'status', IN_STOCK: 'stockStatus', LOW_STOCK: 'stockStatus', OUT_OF_STOCK: 'stockStatus',
  DRAFT: 'poStatus', SENT: 'poStatus', PARTIALLY_RECEIVED: 'poStatus', RECEIVED: 'poStatus', CANCELLED: 'poStatus',
  RECEIPT: 'movementType', ISSUE: 'movementType', RETURN: 'movementType', ADJUSTMENT: 'movementType',
  APPROVED: 'review', FLAGGED: 'review', PENDING: 'review',
};
/** Maps a language-neutral DB code to a translated, colour-coded badge. */
export function StatusBadge({ code, t }: { code: string; t: TFunction }) {
  return <Badge tone={STATUS_TONE[code] ?? 'slate'}>{t(`${STATUS_PREFIX[code] ?? 'status'}.${code}`)}</Badge>;
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <Inbox className="mb-3 h-10 w-10 text-slate-300" />
      <p className="text-sm font-medium text-slate-600">{title}</p>
      {hint && <p className="mt-1 text-sm text-slate-400">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function Table({ children }: { children: React.ReactNode }) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-100">{children}</table>
      </div>
    </div>
  );
}
export const THead = ({ children }: { children: React.ReactNode }) => <thead className="bg-slate-50">{children}</thead>;
export const TBody = ({ children }: { children: React.ReactNode }) => <tbody className="divide-y divide-slate-100">{children}</tbody>;

export function StatCard({ label, value, icon, tone = 'blue', href }: { label: string; value: string; icon: React.ReactNode; tone?: Tone; href?: string }) {
  const body = (
    <div className="card flex items-center gap-4 p-4 transition hover:shadow-md">
      <div className={clsx('flex h-11 w-11 items-center justify-center rounded-lg ring-1 ring-inset', TONES[tone])}>{icon}</div>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <p className="truncate text-2xl font-semibold text-slate-900">{value}</p>
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

/** Sortable column header (server-rendered link, preserves the other query params). */
export function SortHeader({ label, column, sp, basePath }: { label: string; column: string; sp: Record<string, string | undefined>; basePath: string }) {
  const active = sp.sort === column;
  const dir = active && sp.dir === 'asc' ? 'desc' : 'asc';
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (v && k !== 'sort' && k !== 'dir' && k !== 'page') q.set(k, v);
  q.set('sort', column);
  q.set('dir', dir);
  return (
    <th className="th">
      <Link href={`${basePath}?${q.toString()}`} className={clsx('inline-flex items-center gap-1 hover:text-slate-800', active && 'text-slate-900')}>
        {label}
        <span className="text-[10px]">{active ? (sp.dir === 'asc' ? '▲' : '▼') : ''}</span>
      </Link>
    </th>
  );
}

export function Pagination({ page, pageSize, total, sp, basePath, t }: {
  page: number; pageSize: number; total: number; sp: Record<string, string | undefined>; basePath: string; t: TFunction;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const link = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (v && k !== 'page') q.set(k, v);
    q.set('page', String(p));
    return `${basePath}?${q.toString()}`;
  };
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
      <span>{t('common.showing', { from, to, total })}</span>
      <div className="flex items-center gap-2">
        {page > 1 ? <Link className="btn-secondary" href={link(page - 1)}>{t('common.previous')}</Link> : <span className="btn-secondary pointer-events-none opacity-40">{t('common.previous')}</span>}
        <span className="px-1">{t('common.pageOf', { page, pages })}</span>
        {page < pages ? <Link className="btn-secondary" href={link(page + 1)}>{t('common.next')}</Link> : <span className="btn-secondary pointer-events-none opacity-40">{t('common.next')}</span>}
      </div>
    </div>
  );
}

export type FilterField =
  | { name: string; type: 'search'; label?: string; placeholder: string }
  | { name: string; type: 'select'; label: string; options: { value: string; label: string }[] }
  | { name: string; type: 'date'; label: string };

/** GET form: works without client JS, keeps filters in the URL (shareable, refresh-safe). */
export function FilterBar({ fields, sp, basePath, t, hidden }: {
  fields: FilterField[]; sp: Record<string, string | undefined>; basePath: string; t: TFunction; hidden?: Record<string, string | undefined>;
}) {
  return (
    <form method="get" action={basePath} className="card mb-4 flex flex-wrap items-end gap-3 p-4">
      {Object.entries(hidden ?? {}).map(([k, v]) => v ? <input key={k} type="hidden" name={k} value={v} /> : null)}
      {sp.sort && <input type="hidden" name="sort" value={sp.sort} />}
      {sp.dir && <input type="hidden" name="dir" value={sp.dir} />}
      {fields.map((f) => (
        <div key={f.name} className={f.type === 'search' ? 'min-w-[14rem] flex-1' : 'min-w-[9rem]'}>
          {f.type !== 'search' && <label className="label" htmlFor={`f-${f.name}`}>{f.label}</label>}
          {f.type === 'search' && <label className="label" htmlFor={`f-${f.name}`}>{t('common.search')}</label>}
          {f.type === 'search' ? (
            <input id={`f-${f.name}`} name={f.name} defaultValue={sp[f.name] ?? ''} placeholder={f.placeholder} className="input" />
          ) : f.type === 'date' ? (
            <input id={`f-${f.name}`} type="date" name={f.name} defaultValue={sp[f.name] ?? ''} className="input" />
          ) : (
            <select id={`f-${f.name}`} name={f.name} defaultValue={sp[f.name] ?? ''} className="input">
              <option value="">{t('common.all')}</option>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          )}
        </div>
      ))}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary">{t('common.apply')}</button>
        <Link href={basePath} className="btn-secondary">{t('common.reset')}</Link>
      </div>
    </form>
  );
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

export function DefList({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((i) => (
        <div key={i.label}>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{i.label}</dt>
          <dd className="mt-1 text-sm text-slate-800">{i.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Reads, parses and clamps common list params. */
export function listParams(sp: Record<string, string | undefined>, pageSize = 10) {
  const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1);
  return { page, pageSize, from: (page - 1) * pageSize, to: page * pageSize - 1 };
}
/** Escapes characters that are special in PostgREST `or(...)` / ilike filters. */
export const safeSearch = (s: string) => s.replace(/[%,()*\\]/g, ' ').trim();
