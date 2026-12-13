import { FormDialog } from '@/components/FormDialog';
import { ConfirmAction } from '@/components/ConfirmAction';
import { EmptyState, PageHeader, StatusBadge, Table, TBody, THead } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtDate, fmtNumber } from '@/lib/format';
import { saveLocation, setLocationStatus } from '@/app/actions/catalog';
import type { FieldDef } from '@/components/FormDialog';

export default async function LocationsPage() {
  const profile = await requirePermission('catalog.view');
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  const [{ data: rows }, { data: stock }] = await Promise.all([
    supabase.from('locations').select('*').order('name'),
    supabase.from('v_stock_by_location').select('location_id,on_hand'),
  ]);
  const units = new Map<string, number>(), products = new Map<string, number>();
  for (const r of stock ?? []) {
    units.set(r.location_id, (units.get(r.location_id) ?? 0) + r.on_hand);
    if (r.on_hand > 0) products.set(r.location_id, (products.get(r.location_id) ?? 0) + 1);
  }
  const canManage = can(profile.role, 'locations.manage');
  const fields: FieldDef[] = [
    { name: 'name', label: t('common.name'), required: true, colSpan: 2 },
    { name: 'status', label: t('common.status'), type: 'select', required: true, colSpan: 2, options: [{ value: 'active', label: t('status.active') }, { value: 'inactive', label: t('status.inactive') }] },
    { name: 'description', label: t('common.description'), type: 'textarea' },
  ];
  return (
    <>
      <PageHeader title={t('nav.locations')} subtitle={t('location.subtitle')}
        actions={canManage && <FormDialog title={t('location.add')} triggerLabel={t('location.add')} fields={fields} action={saveLocation} initial={{ status: 'active' }} />} />
      {!rows?.length ? <div className="card"><EmptyState title={t('location.empty')} /></div> : (
        <Table>
          <THead><tr><th className="th">{t('common.name')}</th><th className="th">{t('common.description')}</th><th className="th text-right">{t('location.productsStored')}</th><th className="th text-right">{t('location.unitsStored')}</th><th className="th">{t('common.status')}</th><th className="th">{t('common.created')}</th>{canManage && <th className="th" />}</tr></THead>
          <TBody>{rows.map((l) => (
            <tr key={l.id} className="hover:bg-slate-50">
              <td className="td font-medium text-slate-900">{l.name}</td><td className="td text-slate-500">{l.description ?? '—'}</td>
              <td className="td text-right">{fmtNumber(locale, products.get(l.id) ?? 0)}</td><td className="td text-right font-semibold">{fmtNumber(locale, units.get(l.id) ?? 0)}</td>
              <td className="td"><StatusBadge code={l.status} t={t} /></td><td className="td">{fmtDate(locale, l.created_at)}</td>
              {canManage && (
                <td className="td"><div className="flex justify-end gap-2">
                  <FormDialog title={t('location.edit')} triggerLabel={t('common.edit')} icon="edit" variant="ghost" fields={fields} action={saveLocation} initial={{ id: l.id, name: l.name, description: l.description, status: l.status }} />
                  <ConfirmAction small label={l.status === 'active' ? t('common.deactivate') : t('common.activate')} title={t('location.statusTitle')} message={t('location.statusMsg')} action={setLocationStatus.bind(null, l.id, l.status === 'active' ? 'inactive' : 'active')} />
                </div></td>
              )}
            </tr>
          ))}</TBody>
        </Table>
      )}
    </>
  );
}
