import Link from 'next/link';
import { EmptyState, FilterBar, PageHeader, Pagination, SortHeader, StatusBadge, Table, TBody, THead, listParams, safeSearch } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtNumber } from '@/lib/format';

const SORTS = ['name', 'sku', 'category_name', 'supplier_name', 'total_on_hand', 'minimum_stock', 'shortage'];

export default async function LowStockPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission('stock.view');
  const sp = await searchParams;
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  const { page, pageSize, from, to } = listParams(sp, 15);
  const sort = SORTS.includes(sp.sort ?? '') ? sp.sort! : 'shortage';
  const asc = sp.dir ? sp.dir === 'asc' : false;

  let q = supabase.from('v_low_stock').select('*', { count: 'exact' });
  if (sp.q) { const s = safeSearch(sp.q); q = q.or(`sku.ilike.%${s}%,name.ilike.%${s}%`); }
  if (sp.status) q = q.eq('stock_status', sp.status);
  if (sp.category) q = q.eq('category_id', sp.category);
  if (sp.supplier) q = q.eq('supplier_id', sp.supplier);
  const [{ data: rows, count }, { data: cats }, { data: sups }] = await Promise.all([
    q.order(sort, { ascending: asc }).range(from, to),
    supabase.from('categories').select('id,name').order('name'),
    supabase.from('suppliers').select('id,name').order('name'),
  ]);
  return (
    <>
      <PageHeader title={t('nav.lowStock')} subtitle={t('lowStock.subtitle')} />
      <FilterBar basePath="/low-stock" sp={sp} t={t} fields={[
        { name: 'q', type: 'search', placeholder: t('product.searchPlaceholder') },
        { name: 'status', type: 'select', label: t('common.stockStatus'), options: ['LOW_STOCK', 'OUT_OF_STOCK'].map((s) => ({ value: s, label: t(`stockStatus.${s}`) })) },
        { name: 'category', type: 'select', label: t('category.category'), options: (cats ?? []).map((c) => ({ value: c.id, label: c.name })) },
        { name: 'supplier', type: 'select', label: t('supplier.supplier'), options: (sups ?? []).map((c) => ({ value: c.id, label: c.name })) },
      ]} />
      {!rows?.length ? <div className="card"><EmptyState title={t('lowStock.empty')} hint={t('lowStock.emptyHint')} /></div> : (<>
        <Table>
          <THead><tr>
            <SortHeader label={t('product.product')} column="name" sp={sp} basePath="/low-stock" />
            <SortHeader label={t('product.sku')} column="sku" sp={sp} basePath="/low-stock" />
            <SortHeader label={t('category.category')} column="category_name" sp={sp} basePath="/low-stock" />
            <SortHeader label={t('supplier.supplier')} column="supplier_name" sp={sp} basePath="/low-stock" />
            <SortHeader label={t('product.currentStock')} column="total_on_hand" sp={sp} basePath="/low-stock" />
            <SortHeader label={t('product.minimumStock')} column="minimum_stock" sp={sp} basePath="/low-stock" />
            <SortHeader label={t('lowStock.shortage')} column="shortage" sp={sp} basePath="/low-stock" />
            <th className="th">{t('lowStock.locations')}</th><th className="th">{t('common.stockStatus')}</th>
          </tr></THead>
          <TBody>{rows.map((p) => (
            <tr key={p.product_id} className="hover:bg-slate-50">
              <td className="td"><Link className="font-medium text-brand-700 hover:underline" href={`/products/${p.product_id}`}>{p.name}</Link></td>
              <td className="td font-mono text-xs">{p.sku}</td><td className="td">{p.category_name}</td><td className="td">{p.supplier_name ?? '—'}</td>
              <td className="td font-semibold">{fmtNumber(locale, p.total_on_hand)}</td><td className="td">{fmtNumber(locale, p.minimum_stock)}</td>
              <td className="td font-semibold text-red-600">{fmtNumber(locale, p.shortage)}</td>
              <td className="td text-xs">{(p.locations as { location: string; on_hand: number }[]).length ? (p.locations as { location: string; on_hand: number }[]).map((l) => `${l.location}: ${fmtNumber(locale, l.on_hand)}`).join(' · ') : '—'}</td>
              <td className="td"><StatusBadge code={p.stock_status} t={t} /></td>
            </tr>))}</TBody>
        </Table>
        <Pagination page={page} pageSize={pageSize} total={count ?? 0} sp={sp} basePath="/low-stock" t={t} />
      </>)}
    </>
  );
}
