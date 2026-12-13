import Link from 'next/link';
import clsx from 'clsx';
import { Download } from 'lucide-react';
import { MovementTotalsChart, ValueChart } from '@/components/ReportCharts';
import { Card, EmptyState, FilterBar, PageHeader, Pagination, StatCard, StatusBadge, Table, TBody, THead, listParams, type FilterField } from '@/components/ui';
import { Coins, TrendingDown, TrendingUp, Undo2, Scale } from 'lucide-react';
import { requirePermission } from '@/lib/auth';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtCurrency, fmtDateTime, fmtNumber } from '@/lib/format';
import { inventoryReport, movementQuery, movementSummary, valueByCategory } from '@/lib/reports';

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission('reports.view');
  const sp = await searchParams;
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  const tab = ['movements', 'inventory', 'value'].includes(sp.tab ?? '') ? sp.tab! : 'movements';
  const exportQs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== 'page') as [string, string][]);
  exportQs.set('tab', tab);

  const [{ data: products }, { data: categories }, { data: locations }] = await Promise.all([
    supabase.from('products').select('id,name,sku').order('name'),
    supabase.from('categories').select('id,name').order('name'),
    supabase.from('locations').select('id,name').order('name'),
  ]);

  const tabs = ['movements', 'inventory', 'value'] as const;
  const dateFields: FilterField[] = [{ name: 'from', type: 'date', label: t('common.from') }, { name: 'to', type: 'date', label: tab === 'movements' ? t('common.to') : t('reports.asOf') }];
  const fields: FilterField[] = tab === 'movements' ? [
    ...dateFields,
    { name: 'product', type: 'select', label: t('product.product'), options: (products ?? []).map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` })) },
    { name: 'category', type: 'select', label: t('category.category'), options: (categories ?? []).map((c) => ({ value: c.id, label: c.name })) },
    { name: 'location', type: 'select', label: t('location.location'), options: (locations ?? []).map((c) => ({ value: c.id, label: c.name })) },
    { name: 'type', type: 'select', label: t('movements.type'), options: ['RECEIPT', 'ISSUE', 'RETURN', 'ADJUSTMENT'].map((m) => ({ value: m, label: t(`movementType.${m}`) })) },
  ] : [dateFields[1], { name: 'category', type: 'select', label: t('category.category'), options: (categories ?? []).map((c) => ({ value: c.id, label: c.name })) }];

  let body: React.ReactNode;
  if (tab === 'movements') {
    const { page, pageSize, from, to } = listParams(sp, 20);
    const [sum, { data: rows, count }] = await Promise.all([movementSummary(supabase, sp), movementQuery(supabase, sp).range(from, to)]);
    body = (<>
      <div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-5">
        <StatCard label={t('reports.totalReceipts')} value={fmtNumber(locale, sum.receipts)} icon={<TrendingUp className="h-5 w-5" />} tone="green" />
        <StatCard label={t('reports.totalIssues')} value={fmtNumber(locale, sum.issues)} icon={<TrendingDown className="h-5 w-5" />} tone="red" />
        <StatCard label={t('reports.totalReturns')} value={fmtNumber(locale, sum.returns)} icon={<Undo2 className="h-5 w-5" />} />
        <StatCard label={t('reports.totalAdjustments')} value={fmtNumber(locale, sum.adjustments)} icon={<Scale className="h-5 w-5" />} tone="violet" />
        <StatCard label={t('reports.netMovement')} value={(sum.net > 0 ? '+' : '') + fmtNumber(locale, sum.net)} icon={<Coins className="h-5 w-5" />} tone="slate" />
      </div>
      <Card title={t('reports.movementTotals')} className="mb-4"><MovementTotalsChart data={[{ type: 'RECEIPT', qty: sum.receipts }, { type: 'ISSUE', qty: sum.issues }, { type: 'RETURN', qty: sum.returns }, { type: 'ADJUSTMENT', qty: Math.abs(sum.adjustments) }]} /></Card>
      {!rows?.length ? <div className="card"><EmptyState title={t('movements.empty')} hint={t('common.emptyHint')} /></div> : (<>
        <Table>
          <THead><tr><th className="th">{t('common.date')}</th><th className="th">{t('product.product')}</th><th className="th">{t('category.category')}</th><th className="th">{t('movements.type')}</th><th className="th text-right">{t('common.quantity')}</th><th className="th">{t('location.location')}</th><th className="th">{t('common.user')}</th></tr></THead>
          <TBody>{(rows as any[]).map((r) => (
            <tr key={r.id}><td className="td whitespace-nowrap">{fmtDateTime(locale, r.created_at)}</td><td className="td">{r.products.name}<div className="text-xs text-slate-400">{r.products.sku}</div></td><td className="td">{r.products.categories?.name}</td>
              <td className="td"><StatusBadge code={r.movement_type} t={t} /></td>
              <td className={clsx('td text-right font-mono font-semibold', r.signed_quantity > 0 ? 'text-emerald-600' : 'text-red-600')}>{r.signed_quantity > 0 ? '+' : ''}{fmtNumber(locale, r.signed_quantity)}</td>
              <td className="td">{r.locations?.name}</td><td className="td">{r.profiles?.name}</td></tr>))}</TBody>
        </Table>
        <Pagination page={page} pageSize={pageSize} total={count ?? 0} sp={sp} basePath="/reports" t={t} />
      </>)}
    </>);
  } else {
    const { rows: all, locations: locs } = await inventoryReport(supabase, sp.to);
    const rows = sp.category ? all.filter((r) => r.categoryId === sp.category) : all;
    const totalValue = rows.reduce((a, r) => a + r.value, 0);
    if (tab === 'inventory') {
      body = !rows.length ? <div className="card"><EmptyState title={t('product.empty')} /></div> : (
        <Table>
          <THead><tr><th className="th">{t('product.sku')}</th><th className="th">{t('product.product')}</th><th className="th">{t('category.category')}</th><th className="th">{t('supplier.supplier')}</th>
            {locs.map((l) => <th key={l.id} className="th text-right">{l.name}</th>)}<th className="th text-right">{t('reports.totalQuantity')}</th><th className="th text-right">{t('product.minimumStock')}</th><th className="th">{t('common.stockStatus')}</th></tr></THead>
          <TBody>{rows.map((r) => (
            <tr key={r.id}><td className="td font-mono text-xs">{r.sku}</td><td className="td">{r.name}</td><td className="td">{r.category}</td><td className="td">{r.supplier || '—'}</td>
              {locs.map((l) => <td key={l.id} className="td text-right text-slate-600">{r.byLocation[l.id] ? fmtNumber(locale, r.byLocation[l.id]) : '—'}</td>)}
              <td className="td text-right font-semibold">{fmtNumber(locale, r.total)}</td><td className="td text-right">{fmtNumber(locale, r.minimum)}</td><td className="td"><StatusBadge code={r.status} t={t} /></td></tr>))}</TBody>
        </Table>);
    } else {
      const cats = valueByCategory(rows);
      body = (<>
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <StatCard label={t('reports.totalInventoryValue')} value={fmtCurrency(locale, totalValue)} icon={<Coins className="h-5 w-5" />} tone="green" />
          <StatCard label={t('reports.totalQuantity')} value={fmtNumber(locale, rows.reduce((a, r) => a + r.total, 0))} icon={<Scale className="h-5 w-5" />} />
          <StatCard label={t('dashboard.totalProducts')} value={fmtNumber(locale, rows.length)} icon={<TrendingUp className="h-5 w-5" />} tone="violet" />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title={t('reports.valueByCategory')}>{cats.some((c) => c.value > 0) ? <ValueChart data={cats} /> : <EmptyState title={t('common.noData')} />}</Card>
          <Card title={t('reports.valueByCategory')}>
            <ul className="divide-y divide-slate-100 text-sm">{cats.map((c) => <li key={c.name} className="flex justify-between py-2"><span>{c.name} <span className="text-slate-400">({fmtNumber(locale, c.units)})</span></span><b>{fmtCurrency(locale, c.value)}</b></li>)}</ul>
          </Card>
        </div>
        <h2 className="mb-3 mt-6 text-lg font-semibold text-slate-900">{t('reports.valueByProduct')}</h2>
        <Table>
          <THead><tr><th className="th">{t('product.sku')}</th><th className="th">{t('product.product')}</th><th className="th">{t('category.category')}</th><th className="th text-right">{t('reports.totalQuantity')}</th><th className="th text-right">{t('product.unitCost')}</th><th className="th text-right">{t('reports.stockValue')}</th></tr></THead>
          <TBody>{[...rows].sort((a, b) => b.value - a.value).map((r) => (
            <tr key={r.id}><td className="td font-mono text-xs">{r.sku}</td><td className="td">{r.name}</td><td className="td">{r.category}</td><td className="td text-right">{fmtNumber(locale, r.total)}</td>
              <td className="td text-right">{r.unitCost != null ? fmtCurrency(locale, r.unitCost) : '—'}</td><td className="td text-right font-semibold">{fmtCurrency(locale, r.value)}</td></tr>))}</TBody>
        </Table>
      </>);
    }
  }

  return (
    <>
      <PageHeader title={t('nav.reports')} subtitle={t('reports.subtitle')}
        actions={<a className="btn-secondary" href={`/reports/export?${exportQs.toString()}`}><Download className="h-4 w-4" />{t('reports.exportCsv')}</a>} />
      <div className="mb-4 flex gap-1 border-b border-slate-200">
        {tabs.map((k) => (
          <Link key={k} href={`/reports?tab=${k}`} className={clsx('-mb-px border-b-2 px-4 py-2 text-sm font-medium', tab === k ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800')}>{t(`reports.tab.${k}`)}</Link>
        ))}
      </div>
      <FilterBar basePath="/reports" sp={sp} t={t} fields={fields} hidden={{ tab }} />
      {body}
    </>
  );
}
