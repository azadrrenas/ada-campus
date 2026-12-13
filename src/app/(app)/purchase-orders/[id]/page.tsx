import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Pencil } from 'lucide-react';
import { ConfirmAction } from '@/components/ConfirmAction';
import { PoReceiveForm } from '@/components/PoReceiveForm';
import { Card, DefList, EmptyState, PageHeader, StatusBadge, Table, TBody, THead } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtCurrency, fmtDate, fmtDateTime, fmtNumber } from '@/lib/format';
import { cancelPurchaseOrder, sendPurchaseOrder } from '@/app/actions/po';

export default async function PoDetail({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requirePermission('po.view');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  const { data: po } = await supabase.from('v_purchase_orders').select('*').eq('id', id).maybeSingle();
  if (!po) notFound();
  const canManage = can(profile.role, 'po.manage');
  const [{ data: items }, { data: receipts }, { data: locations }] = await Promise.all([
    supabase.from('purchase_order_items').select('id,ordered_quantity,received_quantity,unit_cost,products(name,sku)').eq('purchase_order_id', id).order('id'),
    supabase.from('purchase_order_receipts').select('id,quantity,received_at,notes,products(name,sku),locations(name),profiles(name)').eq('purchase_order_id', id).order('received_at', { ascending: false }),
    canManage ? supabase.from('locations').select('id,name').eq('status', 'active').order('name') : Promise.resolve({ data: [] }),
  ]);
  const lines = (items ?? []) as unknown as { id: string; ordered_quantity: number; received_quantity: number; unit_cost: number; products: { name: string; sku: string } }[];
  const receivable = canManage && ['SENT', 'PARTIALLY_RECEIVED'].includes(po.status);

  return (
    <>
      <Link href="/purchase-orders" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />{t('nav.purchaseOrders')}</Link>
      <PageHeader title={po.po_number} subtitle={po.supplier_name}
        actions={<>
          <StatusBadge code={po.status} t={t} />
          {canManage && po.status === 'DRAFT' && <>
            <Link href={`/purchase-orders/${id}/edit`} className="btn-secondary"><Pencil className="h-4 w-4" />{t('common.edit')}</Link>
            <ConfirmAction variant="primary" label={t('po.markSent')} title={t('po.sendTitle')} message={t('po.sendMsg')} action={sendPurchaseOrder.bind(null, id)} successKey="po.sent" />
          </>}
          {canManage && ['DRAFT', 'SENT'].includes(po.status) && (
            <ConfirmAction variant="danger" label={t('po.cancel')} title={t('po.cancelTitle')} message={t('po.cancelMsg')} action={cancelPurchaseOrder.bind(null, id)} successKey="po.cancelled" />
          )}
        </>} />
      {po.status !== 'DRAFT' && po.status !== 'CANCELLED' && po.status !== 'RECEIVED' && <p className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">{t('po.lockedNotice')}</p>}

      <Card className="mb-6"><DefList items={[
        { label: t('po.number'), value: po.po_number },
        { label: t('supplier.supplier'), value: <Link className="text-brand-700 hover:underline" href={`/suppliers/${po.supplier_id}`}>{po.supplier_name}</Link> },
        { label: t('common.status'), value: <StatusBadge code={po.status} t={t} /> },
        { label: t('po.orderDate'), value: fmtDate(locale, po.order_date) },
        { label: t('po.expectedDelivery'), value: fmtDate(locale, po.expected_delivery_date) },
        { label: t('po.createdBy'), value: po.created_by_name },
        { label: t('po.total'), value: <b>{fmtCurrency(locale, po.total_amount)}</b> },
        { label: t('po.progress'), value: `${fmtNumber(locale, po.received_qty)} / ${fmtNumber(locale, po.ordered_qty)}` },
        { label: t('common.notes'), value: po.notes },
      ]} /></Card>

      <h2 className="mb-3 text-lg font-semibold text-slate-900">{t('po.items')}</h2>
      <Table>
        <THead><tr><th className="th">{t('product.product')}</th><th className="th text-right">{t('po.orderedQty')}</th><th className="th text-right">{t('po.receivedQty')}</th><th className="th text-right">{t('po.remainingQty')}</th><th className="th text-right">{t('product.unitCost')}</th><th className="th text-right">{t('po.lineTotal')}</th></tr></THead>
        <TBody>{lines.map((i) => (
          <tr key={i.id}><td className="td">{i.products.name} <span className="font-mono text-xs text-slate-400">{i.products.sku}</span></td>
            <td className="td text-right">{fmtNumber(locale, i.ordered_quantity)}</td><td className="td text-right">{fmtNumber(locale, i.received_quantity)}</td>
            <td className="td text-right font-semibold">{fmtNumber(locale, i.ordered_quantity - i.received_quantity)}</td>
            <td className="td text-right">{fmtCurrency(locale, i.unit_cost)}</td><td className="td text-right">{fmtCurrency(locale, i.unit_cost * i.ordered_quantity)}</td></tr>
        ))}</TBody>
      </Table>

      {receivable && (
        <div className="mt-8"><Card title={t('po.receiveItems')}>
          <PoReceiveForm poId={id} locations={locations ?? []} items={lines.map((i) => ({ id: i.id, name: i.products.name, sku: i.products.sku, ordered: i.ordered_quantity, received: i.received_quantity }))} />
        </Card></div>
      )}

      <h2 className="mb-3 mt-8 text-lg font-semibold text-slate-900">{t('po.receiptHistory')}</h2>
      {!receipts?.length ? <div className="card"><EmptyState title={t('po.noReceipts')} /></div> : (
        <Table>
          <THead><tr><th className="th">{t('common.dateTime')}</th><th className="th">{t('product.product')}</th><th className="th text-right">{t('po.receivedQty')}</th><th className="th">{t('location.location')}</th><th className="th">{t('stock.responsibleUser')}</th><th className="th">{t('common.notes')}</th></tr></THead>
          <TBody>{(receipts as unknown as { id: string; quantity: number; received_at: string; notes: string | null; products: { name: string }; locations: { name: string }; profiles: { name: string } }[]).map((r) => (
            <tr key={r.id}><td className="td whitespace-nowrap">{fmtDateTime(locale, r.received_at)}</td><td className="td">{r.products.name}</td>
              <td className="td text-right font-semibold text-emerald-600">+{fmtNumber(locale, r.quantity)}</td><td className="td">{r.locations.name}</td><td className="td">{r.profiles.name}</td><td className="td">{r.notes ?? '—'}</td></tr>
          ))}</TBody>
        </Table>
      )}
    </>
  );
}
