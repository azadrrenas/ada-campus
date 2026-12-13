import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ConfirmAction } from '@/components/ConfirmAction';
import { FormDialog } from '@/components/FormDialog';
import { MOVEMENT_SELECT, MovementsTable, type MovementRow } from '@/components/MovementsTable';
import { Card, DefList, EmptyState, FilterBar, PageHeader, Pagination, StatusBadge, Table, TBody, THead, listParams } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtCurrency, fmtDate, fmtNumber } from '@/lib/format';
import { saveProduct, setProductStatus } from '@/app/actions/catalog';
import { productFields } from '../fields';

export default async function ProductDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const profile = await requirePermission('catalog.view');
  const { id } = await params;
  const sp = await searchParams;
  const { t, locale } = await getT();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createSupabase();

  const { data: product } = await supabase.from('v_product_stock').select('*').eq('product_id', id).maybeSingle();
  if (!product) notFound();

  const showHistory = can(profile.role, 'movements.view');
  const { page, pageSize, from, to } = listParams(sp, 15);

  let hist = supabase.from('stock_movements').select(MOVEMENT_SELECT, { count: 'exact' }).eq('product_id', id);
  if (sp.type) hist = hist.eq('movement_type', sp.type);
  if (sp.location) hist = hist.eq('location_id', sp.location);
  if (sp.user) hist = hist.eq('user_id', sp.user);
  if (sp.from) hist = hist.gte('created_at', `${sp.from}T00:00:00`);
  if (sp.to) hist = hist.lt('created_at', new Date(new Date(`${sp.to}T00:00:00Z`).getTime() + 86400000).toISOString());

  const [{ data: byLoc }, { data: locations }, { data: categories }, { data: suppliers }, { data: users }, history] = await Promise.all([
    supabase.from('v_stock_by_location').select('location_id,on_hand').eq('product_id', id),
    supabase.from('locations').select('id,name').order('name'),
    supabase.from('categories').select('id,name').order('name'),
    supabase.from('suppliers').select('id,name').order('name'),
    supabase.from('profiles').select('id,name').order('name'),
    showHistory ? hist.order('created_at', { ascending: false }).range(from, to) : Promise.resolve({ data: [], count: 0 }),
  ]);
  const locName = new Map((locations ?? []).map((l) => [l.id, l.name]));
  const canManage = can(profile.role, 'catalog.manage');
  const next = product.status === 'active' ? 'inactive' : 'active';

  return (
    <>
      <Link href="/products" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />{t('nav.products')}</Link>
      <PageHeader title={product.name} subtitle={product.sku}
        actions={canManage && <>
          <FormDialog title={t('product.edit')} triggerLabel={t('common.edit')} icon="edit" variant="secondary" action={saveProduct}
            fields={productFields(t, categories ?? [], suppliers ?? [])}
            initial={{ id: product.product_id, sku: product.sku, name: product.name, description: product.description, category_id: product.category_id, supplier_id: product.supplier_id, unit: product.unit, minimum_stock: product.minimum_stock, unit_cost: product.unit_cost, status: product.status }} />
          <ConfirmAction label={next === 'inactive' ? t('common.deactivate') : t('common.activate')} title={next === 'inactive' ? t('product.deactivateTitle') : t('product.activateTitle')}
            message={next === 'inactive' ? t('product.deactivateMsg') : t('product.activateMsg')} action={setProductStatus.bind(null, product.product_id, next)} />
        </>} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title={t('product.information')} className="lg:col-span-2">
          <DefList items={[
            { label: t('common.name'), value: product.name },
            { label: t('product.sku'), value: <span className="font-mono">{product.sku}</span> },
            { label: t('category.category'), value: product.category_name },
            { label: t('supplier.supplier'), value: product.supplier_name },
            { label: t('product.unit'), value: product.unit },
            { label: t('product.minimumStock'), value: fmtNumber(locale, product.minimum_stock) },
            { label: t('product.unitCost'), value: product.unit_cost != null ? fmtCurrency(locale, product.unit_cost) : '—' },
            { label: t('common.status'), value: <StatusBadge code={product.status} t={t} /> },
            { label: t('common.created'), value: fmtDate(locale, product.created_at) },
            { label: t('common.description'), value: product.description },
          ]} />
        </Card>
        <Card title={t('product.stockSummary')}>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('product.totalStock')}</p>
          <p className="mt-1 text-4xl font-semibold text-slate-900">{fmtNumber(locale, product.total_on_hand)} <span className="text-base font-normal text-slate-400">{product.unit}</span></p>
          <div className="mt-2"><StatusBadge code={product.stock_status} t={t} /></div>
          {product.stock_status !== 'IN_STOCK' && <p className="mt-2 text-sm text-amber-700">{t('product.belowMinimum')} ({t('lowStock.shortage')}: {fmtNumber(locale, product.shortage)})</p>}
          <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">{t('product.stockByLocation')}</h3>
          {byLoc?.filter((r) => r.on_hand !== 0).length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {byLoc.filter((r) => r.on_hand !== 0).map((r) => (
                <li key={r.location_id} className="flex justify-between py-1.5"><span>{locName.get(r.location_id) ?? '—'}</span><span className="font-semibold">{fmtNumber(locale, r.on_hand)}</span></li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-400">{t('product.noStock')}</p>}
        </Card>
      </div>

      {showHistory && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold text-slate-900">{t('product.movementHistory')}</h2>
          <FilterBar basePath={`/products/${id}`} sp={sp} t={t} fields={[
            { name: 'from', type: 'date', label: t('common.from') },
            { name: 'to', type: 'date', label: t('common.to') },
            { name: 'type', type: 'select', label: t('movements.type'), options: ['RECEIPT', 'ISSUE', 'RETURN', 'ADJUSTMENT'].map((m) => ({ value: m, label: t(`movementType.${m}`) })) },
            { name: 'location', type: 'select', label: t('location.location'), options: (locations ?? []).map((l) => ({ value: l.id, label: l.name })) },
            { name: 'user', type: 'select', label: t('common.user'), options: (users ?? []).map((u) => ({ value: u.id, label: u.name })) },
          ]} />
          <MovementsTable rows={(history.data ?? []) as unknown as MovementRow[]} t={t} locale={locale} showProduct={false} />
          <Pagination page={page} pageSize={pageSize} total={history.count ?? 0} sp={sp} basePath={`/products/${id}`} t={t} />
        </section>
      )}
    </>
  );
}
