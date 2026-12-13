import Link from 'next/link';
import { FormDialog } from '@/components/FormDialog';
import { EmptyState, FilterBar, PageHeader, Table, TBody, THead, safeSearch } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtDate } from '@/lib/format';
import { saveCategory } from '@/app/actions/catalog';
import { categoryFields } from './fields';

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const profile = await requirePermission('catalog.view');
  const sp = await searchParams;
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  let q = supabase.from('categories').select('id,name,description,created_at,products(count)').order('name');
  if (sp.q) { const s = safeSearch(sp.q); q = q.or(`name.ilike.%${s}%,description.ilike.%${s}%`); }
  const { data: rows } = await q;
  return (
    <>
      <PageHeader title={t('nav.categories')} subtitle={t('category.subtitle')}
        actions={can(profile.role, 'catalog.manage') && <FormDialog title={t('category.add')} triggerLabel={t('category.add')} fields={categoryFields(t)} action={saveCategory} />} />
      <FilterBar basePath="/categories" sp={sp} t={t} fields={[{ name: 'q', type: 'search', placeholder: t('category.searchPlaceholder') }]} />
      {!rows?.length ? <div className="card"><EmptyState title={t('category.empty')} hint={t('common.emptyHint')} /></div> : (
        <Table>
          <THead><tr><th className="th">{t('common.name')}</th><th className="th">{t('common.description')}</th><th className="th">{t('category.products')}</th><th className="th">{t('common.created')}</th></tr></THead>
          <TBody>
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="td"><Link href={`/categories/${c.id}`} className="font-medium text-brand-700 hover:underline">{c.name}</Link></td>
                <td className="td text-slate-500">{c.description ?? '—'}</td>
                <td className="td">{(c.products as unknown as { count: number }[])?.[0]?.count ?? 0}</td>
                <td className="td">{fmtDate(locale, c.created_at)}</td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
    </>
  );
}
