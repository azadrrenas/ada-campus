import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ConfirmAction } from '@/components/ConfirmAction';
import { FormDialog } from '@/components/FormDialog';
import { Card, EmptyState, PageHeader, StatusBadge, Table, TBody, THead } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtNumber } from '@/lib/format';
import { deleteCategory, saveCategory } from '@/app/actions/catalog';
import { categoryFields } from '../fields';

export default async function CategoryDetail({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requirePermission('catalog.view');
  const { id } = await params;
  const { t, locale } = await getT();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createSupabase();
  const { data: cat } = await supabase.from('categories').select('*').eq('id', id).maybeSingle();
  if (!cat) notFound();
  const { data: products } = await supabase.from('v_product_stock').select('*').eq('category_id', id).order('name');
  const canManage = can(profile.role, 'catalog.manage');
  return (
    <>
      <Link href="/categories" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />{t('nav.categories')}</Link>
      <PageHeader title={cat.name} subtitle={cat.description ?? undefined}
        actions={canManage && <>
          <FormDialog title={t('category.edit')} triggerLabel={t('common.edit')} icon="edit" variant="secondary" fields={categoryFields(t)} action={saveCategory} initial={{ id: cat.id, name: cat.name, description: cat.description }} />
          <ConfirmAction label={t('common.delete')} variant="danger" title={t('category.deleteTitle')} message={t('category.deleteMsg')} action={deleteCategory.bind(null, cat.id)} redirectTo="/categories" />
        </>} />
      <Card title={`${t('category.products')} (${products?.length ?? 0})`}>
        {!products?.length ? <EmptyState title={t('product.empty')} /> : (
          <Table>
            <THead><tr><th className="th">{t('product.sku')}</th><th className="th">{t('common.name')}</th><th className="th">{t('product.currentStock')}</th><th className="th">{t('common.stockStatus')}</th></tr></THead>
            <TBody>{products.map((p) => (
              <tr key={p.product_id}><td className="td font-mono text-xs">{p.sku}</td>
                <td className="td"><Link className="font-medium text-brand-700 hover:underline" href={`/products/${p.product_id}`}>{p.name}</Link></td>
                <td className="td">{fmtNumber(locale, p.total_on_hand)}</td><td className="td"><StatusBadge code={p.stock_status} t={t} /></td></tr>
            ))}</TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
