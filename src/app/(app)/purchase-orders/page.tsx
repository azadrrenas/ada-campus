import Link from 'next/link';
import { Plus } from 'lucide-react';
import { EmptyState, FilterBar, PageHeader, Pagination, SortHeader, StatusBadge, Table, TBody, THead, listParams, safeSearch } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtCurrency, fmtDate, fmtNumber } from '@/lib/format';

const SORTS = ['po_number', 'supplier_name', 'order_date', 'total_amount', 'status'];

export default async function PurchaseOrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const profile = await requirePermission('po.view');
  const sp = await searchParams;
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  const { page, pageSize, from, to } = listParams(sp, 10);
  const sort = SORTS.includes(sp.sort ?? '') ? sp.sort! : 'order_date';
  let q = supabase.from('v_purchase_orders').select('*', { count: 'exact' });
  if (sp.q) { const s = safeSearch(sp.q); q = q.or(`po_number.ilike.%${s}%,supplier_name.ilike.%${s}%`); }
  if (sp.status) q = q.eq('status', sp.status);
  if (sp.supplier) q = q.eq('supplier_id', sp.supplier);
  const [{ data: rows, count }, { data: sups }] = await Promise.all([
    q.order(sort, { ascending: sp.dir === 'asc' }).order('po_number', { ascending: false }).range(from, to),
    supabase.from('suppliers').select('id,name').order('name'),
  ]);
  return (
    <>
      <PageHeader title={t('nav.purchaseOrders')} subtitle={t('po.subtitle')}
        actions={can(profile.role, 'po.manage') && <Link href="/purchase-orders/new" className="btn-primary"><Plus className="h-4 w-4" />{t('po.create')}</Link>} />
      <FilterBar basePath="/purchase-orders" sp={sp} t={t} fields={[
        { name: 'q', type: 'search', placeholder: t('po.searchPlaceholder') },
        { name: 'status', type: 'select', label: t('common.status'), options: ['DRAFT', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'].map((s) => ({ value: s, label: t(`poStatus.${s}`) })) },
        { name: 'supplier', type: 'select', label: t('supplier.supplier'), options: (sups ?? []).map((s) => ({ value: s.id, label: s.name })) },
      ]} />
      {!rows?.length ? <div className="card"><EmptyState title={t('po.empty')} hint={t('common.emptyHint')} /></div> : (<>
        <Table>
          <THead><tr>
            <SortHeader label={t('po.number')} column="po_number" sp={sp} basePath="/purchase-orders" />
            <SortHeader label={t('supplier.supplier')} column="supplier_name" sp={sp} basePath="/purchase-orders" />
            <SortHeader label={t('po.orderDate')} column="order_date" sp={sp} basePath="/purchase-orders" />
            <th className="th">{t('po.expectedDelivery')}</th><th className="th">{t('po.progress')}</th>
            <SortHeader label={t('po.total')} column="total_amount" sp={sp} basePath="/purchase-orders" />
            <SortHeader label={t('common.status')} column="status" sp={sp} basePath="/purchase-orders" />
          </tr></THead>
          <TBody>{rows.map((p) => (
            <tr key={p.id} className="hover:bg-slate-50">
              <td className="td"><Link className="font-medium text-brand-700 hover:underline" href={`/purchase-orders/${p.id}`}>{p.po_number}</Link></td>
              <td className="td">{p.supplier_name}</td><td className="td">{fmtDate(locale, p.order_date)}</td><td className="td">{fmtDate(locale, p.expected_delivery_date)}</td>
              <td className="td">{fmtNumber(locale, p.received_qty)} / {fmtNumber(locale, p.ordered_qty)}</td>
              <td className="td">{fmtCurrency(locale, p.total_amount)}</td><td className="td"><StatusBadge code={p.status} t={t} /></td>
            </tr>))}</TBody>
        </Table>
        <Pagination page={page} pageSize={pageSize} total={count ?? 0} sp={sp} basePath="/purchase-orders" t={t} />
      </>)}
    </>
  );
}
