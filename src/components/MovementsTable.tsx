import Link from 'next/link';
import { EmptyState, StatusBadge, Table, TBody, THead } from '@/components/ui';
import type { TFunction, Locale } from '@/i18n/dictionaries';
import { fmtDateTime, fmtNumber } from '@/lib/format';

export type MovementRow = {
  id: string;
  created_at: string;
  movement_type: string;
  signed_quantity: number;
  reason: string | null;
  reference: string | null;
  department: string | null;
  products?: { id?: string; sku: string; name: string } | null;
  locations?: { name: string } | null;
  profiles?: { name: string } | null;
  adjustment_reviews?: { status: string; note: string | null } | { status: string; note: string | null }[] | null;
};

export const MOVEMENT_SELECT =
  'id,created_at,movement_type,signed_quantity,reason,reference,department,products(id,sku,name),locations(name),profiles(name),adjustment_reviews(status,note)';

export function MovementsTable({ rows, t, locale, showProduct = true, showReview = false }: {
  rows: MovementRow[]; t: TFunction; locale: Locale; showProduct?: boolean; showReview?: boolean;
}) {
  if (!rows.length) return <div className="card"><EmptyState title={t('movements.empty')} hint={t('common.emptyHint')} /></div>;
  return (
    <Table>
      <THead>
        <tr>
          <th className="th">{t('common.dateTime')}</th>
          {showProduct && <th className="th">{t('product.product')}</th>}
          <th className="th">{t('movements.type')}</th>
          <th className="th text-right">{t('common.quantity')}</th>
          <th className="th">{t('location.location')}</th>
          <th className="th">{t('common.user')}</th>
          <th className="th">{t('common.reference')}</th>
          <th className="th">{t('movements.reasonNotes')}</th>
          {showReview && <th className="th">{t('adjustments.review')}</th>}
        </tr>
      </THead>
      <TBody>
        {rows.map((r) => {
          const review = Array.isArray(r.adjustment_reviews) ? r.adjustment_reviews[0] : r.adjustment_reviews;
          return (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className="td whitespace-nowrap">{fmtDateTime(locale, r.created_at)}</td>
              {showProduct && (
                <td className="td">
                  {r.products ? <Link href={`/products/${r.products.id}`} className="font-medium text-brand-700 hover:underline">{r.products.name}</Link> : '—'}
                  {r.products && <div className="text-xs text-slate-400">{r.products.sku}</div>}
                </td>
              )}
              <td className="td"><StatusBadge code={r.movement_type} t={t} /></td>
              <td className={`td text-right font-mono font-semibold ${r.signed_quantity > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {r.signed_quantity > 0 ? '+' : ''}{fmtNumber(locale, r.signed_quantity)}
              </td>
              <td className="td">{r.locations?.name ?? '—'}</td>
              <td className="td">{r.profiles?.name ?? '—'}</td>
              <td className="td">{r.reference ?? '—'}</td>
              <td className="td max-w-xs truncate" title={[r.department, r.reason].filter(Boolean).join(' · ')}>
                {[r.department, r.reason].filter(Boolean).join(' · ') || '—'}
              </td>
              {showReview && <td className="td">{review ? <StatusBadge code={review.status} t={t} /> : <StatusBadge code="PENDING" t={t} />}</td>}
            </tr>
          );
        })}
      </TBody>
    </Table>
  );
}
