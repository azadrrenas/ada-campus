import { PageHeader } from '@/components/ui';
import { PoForm } from '@/components/PoForm';
import { requirePermission } from '@/lib/auth';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';

export default async function NewPo() {
  await requirePermission('po.manage');
  const { t } = await getT();
  const supabase = await createSupabase();
  const [{ data: suppliers }, { data: products }] = await Promise.all([
    supabase.from('suppliers').select('id,name').eq('status', 'active').order('name'),
    supabase.from('products').select('id,sku,name,unit_cost,supplier_id').eq('status', 'active').order('name'),
  ]);
  return (<>
    <PageHeader title={t('po.create')} subtitle={t('po.createSubtitle')} />
    <PoForm suppliers={suppliers ?? []} products={(products ?? []).map((p) => ({ id: p.id, label: `${p.name} (${p.sku})`, unit_cost: p.unit_cost, supplier_id: p.supplier_id }))} />
  </>);
}
