import Link from 'next/link';
import { FormDialog } from '@/components/FormDialog';
import { EmptyState, FilterBar, PageHeader, StatusBadge, Table, TBody, THead, safeSearch } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtDate } from '@/lib/format';
import { saveSupplier } from '@/app/actions/catalog';
import { supplierFields } from './fields';

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const profile = await requirePermission('catalog.view');
  const sp = await searchParams;
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  let q = supabase.from('suppliers').select('*').order('name');
  if (sp.q) { const s = safeSearch(sp.q); q = q.or(`name.ilike.%${s}%,contact_person.ilike.%${s}%,email.ilike.%${s}%`); }
  if (sp.status) q = q.eq('status', sp.status);
  const { data: rows } = await q;
  return (
    <>
      <PageHeader title={t('nav.suppliers')} subtitle={t('supplier.subtitle')}
        actions={can(profile.role, 'catalog.manage') && <FormDialog title={t('supplier.add')} triggerLabel={t('supplier.add')} fields={supplierFields(t)} action={saveSupplier} initial={{ status: 'active' }} />} />
      <FilterBar basePath="/suppliers" sp={sp} t={t} fields={[
        { name: 'q', type: 'search', placeholder: t('supplier.searchPlaceholder') },
        { name: 'status', type: 'select', label: t('common.status'), options: ['active', 'inactive'].map((s) => ({ value: s, label: t(`status.${s}`) })) },
      ]} />
      {!rows?.length ? <div className="card"><EmptyState title={t('supplier.empty')} hint={t('common.emptyHint')} /></div> : (
        <Table>
          <THead><tr><th className="th">{t('common.name')}</th><th className="th">{t('supplier.contactPerson')}</th><th className="th">{t('common.email')}</th><th className="th">{t('supplier.phone')}</th><th className="th">{t('common.status')}</th><th className="th">{t('common.created')}</th></tr></THead>
          <TBody>{rows.map((s) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="td"><Link href={`/suppliers/${s.id}`} className="font-medium text-brand-700 hover:underline">{s.name}</Link></td>
              <td className="td">{s.contact_person ?? '—'}</td><td className="td">{s.email ?? '—'}</td><td className="td">{s.phone ?? '—'}</td>
              <td className="td"><StatusBadge code={s.status} t={t} /></td><td className="td">{fmtDate(locale, s.created_at)}</td>
            </tr>
          ))}</TBody>
        </Table>
      )}
    </>
  );
}
