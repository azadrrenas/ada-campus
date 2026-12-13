'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/client';
import { fmtNumber } from '@/lib/format';
import { receivePurchaseOrder } from '@/app/actions/po';

export function PoReceiveForm({ poId, items, locations }: {
  poId: string;
  items: { id: string; name: string; sku: string; ordered: number; received: number }[];
  locations: { id: string; name: string }[];
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [qty, setQty] = useState<Record<string, string>>({});
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [err, setErr] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await receivePurchaseOrder({
        po_id: poId, location_id: location, notes, idempotency_key: key,
        items: items.map((i) => ({ item_id: i.id, quantity: Number(qty[i.id] || 0) })),
      });
      if (res.ok) { toast.success(t('po.receiptRecorded')); setQty({}); setNotes(''); setErr(null); setKey(crypto.randomUUID()); router.refresh(); }
      else { setErr(res.fieldErrors?.location_id ?? null); toast.error(t(`error.${res.error}`)); }
    });
  }
  return (
    <form onSubmit={submit} noValidate>
      <div className="mb-4 grid gap-4 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="rl">{t('po.receiptLocation')} *</label>
          <select id="rl" className="input" value={location} onChange={(e) => setLocation(e.target.value)}>
            <option value="">{t('common.select')}</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          {err && <p className="mt-1 text-xs font-medium text-red-600">{t(err)}</p>}
        </div>
        <div>
          <label className="label" htmlFor="rn">{t('common.notes')}</label>
          <input id="rn" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-full">
          <thead className="bg-slate-50"><tr>
            <th className="th">{t('product.product')}</th><th className="th text-right">{t('po.orderedQty')}</th><th className="th text-right">{t('po.receivedQty')}</th><th className="th text-right">{t('po.remainingQty')}</th><th className="th w-40">{t('po.receiveNow')}</th>
          </tr></thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((i) => {
              const remaining = i.ordered - i.received;
              return (
                <tr key={i.id}>
                  <td className="td">{i.name} <span className="font-mono text-xs text-slate-400">{i.sku}</span></td>
                  <td className="td text-right">{fmtNumber(locale, i.ordered)}</td>
                  <td className="td text-right">{fmtNumber(locale, i.received)}</td>
                  <td className="td text-right font-semibold">{fmtNumber(locale, remaining)}</td>
                  <td className="td"><input type="number" min="0" max={remaining} step="1" disabled={remaining === 0} aria-label={t('po.receiveNow')} className="input" value={qty[i.id] ?? ''} onChange={(e) => setQty({ ...qty, [i.id]: e.target.value })} />
                    {Number(qty[i.id]) > remaining && <p className="mt-1 text-xs font-medium text-red-600">{t('error.EXCEEDS_REMAINING')}</p>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex justify-end"><button type="submit" className="btn-primary" disabled={pending}>{pending ? t('common.saving') : t('po.recordReceipt')}</button></div>
    </form>
  );
}
