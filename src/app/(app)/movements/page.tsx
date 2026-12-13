import { MOVEMENT_SELECT, MovementsTable, type MovementRow } from '@/components/MovementsTable';
import { FilterBar, PageHeader, Pagination, listParams, safeSearch } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';

export default async function MovementsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission('movements.view');
  const sp = await searchParams;
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  const { page, pageSize, from, to } = listParams(sp, 20);

  let q = supabase.from('stock_movements').select(MOVEMENT_SELECT.replace('products(', 'products!inner('), { count: 'exact' });
  if (sp.type) q = q.eq('movement_type', sp.type);
  if (sp.location) q = q.eq('location_id', sp.location);
  if (sp.product) q = q.eq('product_id', sp.product);
  if (sp.user) q = q.eq('user_id', sp.user);
  if (sp.from) q = q.gte('created_at', `${sp.from}T00:00:00`);
  if (sp.to) q = q.lt('created_at', new Date(new Date(`${sp.to}T00:00:00Z`).getTime() + 86400000).toISOString());
  if (sp.q) { const s = safeSearch(sp.q); q = q.or(`reference.ilike.%${s}%,reason.ilike.%${s}%,department.ilike.%${s}%`); }

  const [{ data: rows, count }, { data: products }, { data: locations }, { data: users }] = await Promise.all([
    q.order('created_at', { ascending: false }).range(from, to),
    supabase.from('products').select('id,name,sku').order('name'),
    supabase.from('locations').select('id,name').order('name'),
    supabase.from('profiles').select('id,name').order('name'),
  ]);
  return (
    <>
      <PageHeader title={t('nav.movements')} subtitle={t('movements.subtitle')} />
      <FilterBar basePath="/movements" sp={sp} t={t} fields={[
        { name: 'q', type: 'search', placeholder: t('movements.searchPlaceholder') },
        { name: 'from', type: 'date', label: t('common.from') },
        { name: 'to', type: 'date', label: t('common.to') },
        { name: 'product', type: 'select', label: t('product.product'), options: (products ?? []).map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` })) },
        { name: 'type', type: 'select', label: t('movements.type'), options: ['RECEIPT', 'ISSUE', 'RETURN', 'ADJUSTMENT'].map((m) => ({ value: m, label: t(`movementType.${m}`) })) },
        { name: 'location', type: 'select', label: t('location.location'), options: (locations ?? []).map((l) => ({ value: l.id, label: l.name })) },
        { name: 'user', type: 'select', label: t('common.user'), options: (users ?? []).map((u) => ({ value: u.id, label: u.name })) },
      ]} />
      <MovementsTable rows={(rows ?? []) as unknown as MovementRow[]} t={t} locale={locale} />
      <Pagination page={page} pageSize={pageSize} total={count ?? 0} sp={sp} basePath="/movements" t={t} />
    </>
  );
}
