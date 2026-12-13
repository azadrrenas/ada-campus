import Link from 'next/link';
import { AlertTriangle, Boxes, Coins, FileClock, Layers, Package, PackageMinus, PackagePlus, PackageX, Plus, ShoppingCart, SlidersHorizontal, Tags, Truck, Undo2 } from 'lucide-react';
import { DashboardCharts } from '@/components/DashboardCharts';
import { MOVEMENT_SELECT, MovementsTable, type MovementRow } from '@/components/MovementsTable';
import { ErrorState, PageHeader, StatCard } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtCurrency, fmtNumber } from '@/lib/format';

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const profile = await requirePermission('dashboard.view');
  const sp = await searchParams;
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  const role = profile.role;

  const [summary, daily, byCat, lowest, recent] = await Promise.all([
    supabase.rpc('rpc_dashboard_summary').single(),
    supabase.rpc('rpc_movements_daily', { p_days: 28 }),
    supabase.rpc('rpc_stock_by_category'),
    supabase.from('v_product_stock').select('name,total_on_hand,minimum_stock').eq('status', 'active').order('total_on_hand').order('name').limit(8),
    can(role, 'movements.view')
      ? supabase.from('stock_movements').select(MOVEMENT_SELECT).order('created_at', { ascending: false }).limit(10)
      : Promise.resolve({ data: [] as unknown[] }),
  ]);
  if (summary.error || !summary.data) return <ErrorState message={t('error.page')} />;
  const s = summary.data as { total_products: number; total_categories: number; total_suppliers: number; total_units: number; low_stock: number; out_of_stock: number; pending_pos: number; inventory_value: number };

  const actions = [
    { href: '/receiving', label: t('nav.receiving'), icon: PackagePlus, show: can(role, 'stock.post') },
    { href: '/issuing', label: t('nav.issuing'), icon: PackageMinus, show: can(role, 'stock.post') },
    { href: '/returns', label: t('dashboard.recordReturn'), icon: Undo2, show: can(role, 'stock.post') },
    { href: '/adjustments', label: t('dashboard.createAdjustment'), icon: SlidersHorizontal, show: can(role, 'stock.post') },
    { href: '/products?new=1', label: t('product.add'), icon: Plus, show: can(role, 'catalog.manage') },
    { href: '/purchase-orders/new', label: t('po.create'), icon: ShoppingCart, show: can(role, 'po.manage') },
  ].filter((a) => a.show);

  return (
    <>
      <PageHeader title={t('nav.dashboard')} subtitle={t('dashboard.welcome', { name: profile.name })} />
      {sp.denied && <div className="mb-4"><ErrorState message={t('error.FORBIDDEN')} /></div>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t('dashboard.totalProducts')} value={fmtNumber(locale, s.total_products)} icon={<Package className="h-5 w-5" />} href="/products" />
        <StatCard label={t('dashboard.totalCategories')} value={fmtNumber(locale, s.total_categories)} icon={<Tags className="h-5 w-5" />} tone="violet" href="/categories" />
        <StatCard label={t('dashboard.totalSuppliers')} value={fmtNumber(locale, s.total_suppliers)} icon={<Truck className="h-5 w-5" />} tone="slate" href="/suppliers" />
        <StatCard label={t('dashboard.totalUnits')} value={fmtNumber(locale, s.total_units)} icon={<Boxes className="h-5 w-5" />} tone="green" />
        <StatCard label={t('dashboard.lowStock')} value={fmtNumber(locale, s.low_stock)} icon={<AlertTriangle className="h-5 w-5" />} tone="amber" href="/low-stock?status=LOW_STOCK" />
        <StatCard label={t('dashboard.outOfStock')} value={fmtNumber(locale, s.out_of_stock)} icon={<PackageX className="h-5 w-5" />} tone="red" href="/low-stock?status=OUT_OF_STOCK" />
        {can(role, 'po.view') && <StatCard label={t('dashboard.pendingPOs')} value={fmtNumber(locale, s.pending_pos)} icon={<FileClock className="h-5 w-5" />} href="/purchase-orders" />}
        <StatCard label={t('dashboard.inventoryValue')} value={fmtCurrency(locale, s.inventory_value)} icon={<Coins className="h-5 w-5" />} tone="green" />
      </div>

      {actions.length > 0 && (
        <section className="card mt-6 p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">{t('dashboard.quickActions')}</h2>
          <div className="flex flex-wrap gap-2">
            {actions.map((a) => <Link key={a.href} href={a.href} className="btn-secondary"><a.icon className="h-4 w-4 text-brand-600" />{a.label}</Link>)}
          </div>
        </section>
      )}

      <div className="mt-6">
        <DashboardCharts
          daily={(daily.data ?? []).map((d: { day: string; receipts: number; issues: number; returns: number; adjustments: number }) => ({ ...d, receipts: Number(d.receipts), issues: Number(d.issues), returns: Number(d.returns), adjustments: Number(d.adjustments) }))}
          categories={(byCat.data ?? []).map((c: { category_name: string; units: number }) => ({ name: c.category_name, units: Number(c.units) }))}
          lowest={(lowest.data ?? []).map((p) => ({ name: p.name, stock: p.total_on_hand, minimum: p.minimum_stock }))}
        />
      </div>

      {can(role, 'movements.view') && (
        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900"><Layers className="mr-2 inline h-5 w-5 text-slate-400" />{t('dashboard.recentActivity')}</h2>
            <Link href="/movements" className="text-sm font-medium text-brand-700 hover:underline">{t('common.viewAll')}</Link>
          </div>
          <MovementsTable rows={(recent.data ?? []) as unknown as MovementRow[]} t={t} locale={locale} />
        </section>
      )}
    </>
  );
}
