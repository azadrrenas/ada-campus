import { notFound, redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { PoForm } from '@/components/PoForm';
import { requirePermission } from '@/lib/auth';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';

export default async function EditPo({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission('po.manage');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { t } = await getT();
  const supabase = await createSupabase();
  const { data: po } = await supabase.from('purchase_orders').select('*, purchase_order_items(product_id,ordered_quantity,unit_cost)').eq('id', id).maybeSingle();
  if (!po) notFound();
  if (po.status !== 'DRAFT') redirect(`/purchase-orders/${id}`);   // sent orders are locked (controlled workflow)
  const [{ data: suppliers }, { data: products }] = await Promise.all([
    supabase.from('suppliers').select('id,name').eq('status', 'active').order('name'),
    supabase.from('products').select('id,sku,name,unit_cost,supplier_id').eq('status', 'active').order('name'),
  ]);
  return (<>
    <PageHeader title={`${t('po.edit')} ${po.po_number}`} />
    <PoForm id={id} suppliers={suppliers ?? []} products={(products ?? []).map((p) => ({ id: p.id, label: `${p.name} (${p.sku})`, unit_cost: p.unit_cost, supplier_id: p.supplier_id }))}
      initial={{ supplier_id: po.supplier_id, expected: po.expected_delivery_date ?? '', notes: po.notes ?? '',
        lines: (po.purchase_order_items as { product_id: string; ordered_quantity: number; unit_cost: number }[]).map((i) => ({ product_id: i.product_id, quantity: String(i.ordered_quantity), unit_cost: String(i.unit_cost) })) }} />
  </>);
}
