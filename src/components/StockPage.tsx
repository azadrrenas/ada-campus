import { ConfirmAction } from '@/components/ConfirmAction';
import { MOVEMENT_SELECT, MovementsTable, type MovementRow } from '@/components/MovementsTable';
import { StockForm } from '@/components/StockForm';
import { PageHeader } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { adjustStock, issueStock, receiveStock, returnStock, reviewAdjustment } from '@/app/actions/stock';
import type { MovementType } from '@/lib/domain';

const ACTIONS = { RECEIPT: receiveStock, ISSUE: issueStock, RETURN: returnStock, ADJUSTMENT: adjustStock };
const TITLE = { RECEIPT: 'nav.receiving', ISSUE: 'nav.issuing', RETURN: 'nav.returns', ADJUSTMENT: 'nav.adjustments' } as const;

/** Shared page for receiving / issuing / returns / adjustments. */
export async function StockPage({ kind, searchParams }: { kind: MovementType; searchParams?: Record<string, string | undefined> }) {
  const profile = await requirePermission(kind === 'ADJUSTMENT' ? 'movements.view' : 'stock.post');
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  const canPost = can(profile.role, 'stock.post');
  const canReview = kind === 'ADJUSTMENT' && can(profile.role, 'adjustment.review');

  const [{ data: products }, { data: locations }, { data: suppliers }, { data: recent }] = await Promise.all([
    canPost ? supabase.from('products').select('id,sku,name,unit').eq('status', 'active').order('name') : Promise.resolve({ data: [] }),
    canPost ? supabase.from('locations').select('id,name').eq('status', 'active').order('name') : Promise.resolve({ data: [] }),
    kind === 'RECEIPT' ? supabase.from('suppliers').select('id,name').eq('status', 'active').order('name') : Promise.resolve({ data: [] }),
    supabase.from('stock_movements').select(MOVEMENT_SELECT).eq('movement_type', kind).order('created_at', { ascending: false }).limit(kind === 'ADJUSTMENT' ? 25 : 10),
  ]);
  const rows = (recent ?? []) as unknown as MovementRow[];

  return (
    <>
      <PageHeader title={t(TITLE[kind])} subtitle={t(`stock.subtitle.${kind}`)} />
      {canPost && (
        <StockForm kind={kind} userName={profile.name} action={ACTIONS[kind]} defaultProduct={searchParams?.product}
          products={(products ?? []).map((p) => ({ id: p.id, label: `${p.name} (${p.sku})`, unit: p.unit }))}
          locations={(locations ?? []).map((l) => ({ id: l.id, label: l.name }))}
          suppliers={(suppliers ?? []).map((s) => ({ id: s.id, label: s.name }))} />
      )}
      {kind === 'ADJUSTMENT' && <p className="mt-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">{t('adjustments.policy')}</p>}
      <h2 className="mb-3 mt-8 text-lg font-semibold text-slate-900">{kind === 'ADJUSTMENT' ? t('adjustments.history') : t('stock.recent')}</h2>
      <MovementsTable rows={rows} t={t} locale={locale} showReview={kind === 'ADJUSTMENT'} />
      {canReview && rows.some((r) => !(Array.isArray(r.adjustment_reviews) ? r.adjustment_reviews[0] : r.adjustment_reviews)) && (
        <div className="card mt-4 p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-800">{t('adjustments.pendingReview')}</h3>
          <ul className="divide-y divide-slate-100 text-sm">
            {rows.filter((r) => !(Array.isArray(r.adjustment_reviews) ? r.adjustment_reviews[0] : r.adjustment_reviews)).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b>{r.products?.name}</b> · {r.signed_quantity > 0 ? '+' : ''}{r.signed_quantity} · {r.locations?.name} · {r.profiles?.name}</span>
                <span className="flex gap-2">
                  <ConfirmAction small variant="primary" label={t('review.APPROVED')} title={t('adjustments.approveTitle')} message={t('adjustments.approveMsg')} action={reviewAdjustment.bind(null, r.id, 'APPROVED')} successKey="adjustments.reviewed" />
                  <ConfirmAction small variant="danger" label={t('review.FLAGGED')} title={t('adjustments.flagTitle')} message={t('adjustments.flagMsg')} action={reviewAdjustment.bind(null, r.id, 'FLAGGED')} successKey="adjustments.reviewed" />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
