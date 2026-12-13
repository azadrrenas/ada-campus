import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ConfirmAction } from '@/components/ConfirmAction';
import { FormDialog } from '@/components/FormDialog';
import { Card, DefList, EmptyState, PageHeader, StatusBadge, Table, TBody, THead } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtCurrency, fmtDate, fmtNumber } from '@/lib/format';
import { saveSupplier, setSupplierStatus } from '@/app/actions/catalog';
import { supplierFields } from '../fields';

export default async function SupplierDetail({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requirePermission('catalog.view');
  const { id } = await params;
  const { t, locale } = await getT();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createSupabase();
  const { data: s } = await supabase.from('suppliers').select('*').eq('id', id).maybeSingle();
  if (!s) notFound();
  const showPo = can(profile.role, 'po.view');
  const [{ data: products }, { data: pos }] = await Promise.all([
    supabase.from('v_product_stock').select('*').eq('supplier_id', id).order('name'),
    showPo ? supabase.from('v_purchase_orders').select('*').eq('supplier_id', id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
  ]);
  const canManage = can(profile.role, 'catalog.manage');
  const next = s.status === 'active' ? 'inactive' : 'active';
  return (
    <>
      <Link href="/suppliers" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />{t('nav.suppliers')}</Link>
      <PageHeader title={s.name} actions={canManage && <>
        <FormDialog title={t('supplier.edit')} triggerLabel={t('common.edit')} icon="edit" variant="secondary" fields={supplierFields(t)} action={saveSupplier} initial={{ ...s }} />
        <ConfirmAction label={next === 'inactive' ? t('common.deactivate') : t('common.activate')} title={t('supplier.statusTitle')} message={t('supplier.statusMsg')} action={setSupplierStatus.bind(null, s.id, next)} />
      </>} />
      <Card className="mb-6"><DefList items={[
        { label: t('supplier.contactPerson'), value: s.contact_person }, { label: t('common.email'), value: s.email }, { label: t('supplier.phone'), value: s.phone },
        { label: t('supplier.address'), value: s.address }, { label: t('common.status'), value: <StatusBadge code={s.status} t={t} /> }, { label: t('common.created'), value: fmtDate(locale, s.created_at) },
        { label: t('common.notes'), value: s.notes },
      ]} /></Card>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title={`${t('supplier.productsSupplied')} (${products?.length ?? 0})`}>
          {!products?.length ? <EmptyState title={t('product.empty')} /> : (
            <ul className="divide-y divide-slate-100 text-sm">{products.map((p) => (
              <li key={p.product_id} className="flex items-center justify-between py-2">
                <Link className="font-medium text-brand-700 hover:underline" href={`/products/${p.product_id}`}>{p.name} <span className="font-mono text-xs text-slate-400">{p.sku}</span></Link>
                <span className="flex items-center gap-2">{fmtNumber(locale, p.total_on_hand)}<StatusBadge code={p.stock_status} t={t} /></span>
              </li>))}</ul>
          )}
        </Card>
        {showPo && (
          <Card title={`${t('supplier.purchaseOrders')} (${pos?.length ?? 0})`}>
            {!pos?.length ? <EmptyState title={t('po.empty')} /> : (
              <Table><THead><tr><th className="th">{t('po.number')}</th><th className="th">{t('po.orderDate')}</th><th className="th">{t('common.status')}</th><th className="th text-right">{t('po.total')}</th></tr></THead>
                <TBody>{pos.map((p) => (
                  <tr key={p.id}><td className="td"><Link className="font-medium text-brand-700 hover:underline" href={`/purchase-orders/${p.id}`}>{p.po_number}</Link></td>
                    <td className="td">{fmtDate(locale, p.order_date)}</td><td className="td"><StatusBadge code={p.status} t={t} /></td><td className="td text-right">{fmtCurrency(locale, p.total_amount)}</td></tr>
                ))}</TBody></Table>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
