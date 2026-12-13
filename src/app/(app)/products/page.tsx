import Link from 'next/link';
import { Package } from 'lucide-react';
import { FormDialog } from '@/components/FormDialog';
import { EmptyState, ErrorState, FilterBar, PageHeader, Pagination, SortHeader, StatusBadge, Table, TBody, THead, listParams, safeSearch } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtCurrency, fmtNumber } from '@/lib/format';
import { saveProduct } from '@/app/actions/catalog';
import { productFields } from './fields';

const SORTS = ['sku', 'name', 'category_name', 'supplier_name', 'total_on_hand', 'minimum_stock'];

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const profile = await requirePermission('catalog.view');
  const sp = await searchParams;
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  const { page, pageSize, from, to } = listParams(sp, 10);
  const sort = SORTS.includes(sp.sort ?? '') ? sp.sort! : 'name';

  let query = supabase.from('v_product_stock').select('*', { count: 'exact' });
  if (sp.q) { const s = safeSearch(sp.q); query = query.or(`sku.ilike.%${s}%,name.ilike.%${s}%`); }
  if (sp.category) query = query.eq('category_id', sp.category);
  if (sp.supplier) query = query.eq('supplier_id', sp.supplier);
  if (sp.stock) query = query.eq('stock_status', sp.stock);
  if (sp.active) query = query.eq('status', sp.active);
  const [{ data: rows, count, error }, { data: categories }, { data: suppliers }] = await Promise.all([
    query.order(sort, { ascending: sp.dir !== 'desc' }).range(from, to),
    supabase.from('categories').select('id,name').order('name'),
    supabase.from('suppliers').select('id,name').order('name'),
  ]);
  const canManage = can(profile.role, 'catalog.manage');

  return (
    <>
      <PageHeader title={t('nav.products')} subtitle={t('product.subtitle')}
        actions={canManage && (
          <FormDialog title={t('product.add')} triggerLabel={t('product.add')} action={saveProduct}
            fields={productFields(t, categories ?? [], suppliers ?? [])} initial={{ status: 'active', unit: 'pcs', minimum_stock: 0 }} autoOpen={sp.new === '1'} />
        )} />
      <FilterBar basePath="/products" sp={sp} t={t} fields={[
        { name: 'q', type: 'search', placeholder: t('product.searchPlaceholder') },
        { name: 'category', type: 'select', label: t('category.category'), options: (categories ?? []).map((c) => ({ value: c.id, label: c.name })) },
        { name: 'supplier', type: 'select', label: t('supplier.supplier'), options: (suppliers ?? []).map((c) => ({ value: c.id, label: c.name })) },
        { name: 'stock', type: 'select', label: t('common.stockStatus'), options: ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'].map((s) => ({ value: s, label: t(`stockStatus.${s}`) })) },
        { name: 'active', type: 'select', label: t('common.status'), options: ['active', 'inactive'].map((s) => ({ value: s, label: t(`status.${s}`) })) },
      ]} />
      {error ? <ErrorState message={t('error.page')} /> : !rows?.length ? (
        <div className="card"><EmptyState title={t('product.empty')} hint={t('common.emptyHint')} /></div>
      ) : (
        <>
          <Table>
            <THead><tr>
              <SortHeader label={t('product.sku')} column="sku" sp={sp} basePath="/products" />
              <SortHeader label={t('common.name')} column="name" sp={sp} basePath="/products" />
              <SortHeader label={t('category.category')} column="category_name" sp={sp} basePath="/products" />
              <SortHeader label={t('supplier.supplier')} column="supplier_name" sp={sp} basePath="/products" />
              <SortHeader label={t('product.currentStock')} column="total_on_hand" sp={sp} basePath="/products" />
              <SortHeader label={t('product.minimumStock')} column="minimum_stock" sp={sp} basePath="/products" />
              <th className="th">{t('product.unitCost')}</th>
              <th className="th">{t('common.stockStatus')}</th>
              <th className="th">{t('common.status')}</th>
            </tr></THead>
            <TBody>
              {rows.map((p) => (
                <tr key={p.product_id} className="hover:bg-slate-50">
                  <td className="td font-mono text-xs">{p.sku}</td>
                  <td className="td"><Link href={`/products/${p.product_id}`} className="font-medium text-brand-700 hover:underline">{p.name}</Link></td>
                  <td className="td">{p.category_name}</td>
                  <td className="td">{p.supplier_name ?? '—'}</td>
                  <td className="td font-semibold">{fmtNumber(locale, p.total_on_hand)} <span className="font-normal text-slate-400">{p.unit}</span></td>
                  <td className="td">{fmtNumber(locale, p.minimum_stock)}</td>
                  <td className="td">{p.unit_cost != null ? fmtCurrency(locale, p.unit_cost) : '—'}</td>
                  <td className="td"><StatusBadge code={p.stock_status} t={t} /></td>
                  <td className="td"><StatusBadge code={p.status} t={t} /></td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={pageSize} total={count ?? 0} sp={sp} basePath="/products" t={t} />
        </>
      )}
    </>
  );
}
