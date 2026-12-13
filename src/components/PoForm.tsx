'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n/client';
import { fmtCurrency } from '@/lib/format';
import { savePurchaseOrder } from '@/app/actions/po';

type Line = { product_id: string; quantity: string; unit_cost: string };

export function PoForm({ id, suppliers, products, initial }: {
  id?: string;
  suppliers: { id: string; name: string }[];
  products: { id: string; label: string; unit_cost: number | null; supplier_id: string | null }[];
  initial?: { supplier_id: string; expected: string; notes: string; lines: Line[] };
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [supplier, setSupplier] = useState(initial?.supplier_id ?? '');
  const [expected, setExpected] = useState(initial?.expected ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [lines, setLines] = useState<Line[]>(initial?.lines?.length ? initial.lines : [{ product_id: '', quantity: '', unit_cost: '' }]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const total = lines.reduce((a, l) => a + (Number(l.quantity) || 0) * (Number(l.unit_cost) || 0), 0);
  const update = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  // products of the chosen supplier first
  const sorted = [...products].sort((a, b) => Number(b.supplier_id === supplier) - Number(a.supplier_id === supplier));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await savePurchaseOrder({
        id: id ?? null, supplier_id: supplier, expected_delivery_date: expected || null, notes,
        items: lines.filter((l) => l.product_id).map((l) => ({ product_id: l.product_id, quantity: Number(l.quantity), unit_cost: Number(l.unit_cost || 0) })),
      });
      if (res.ok) { toast.success(t('toast.saved')); router.push(`/purchase-orders/${res.data!.id}`); router.refresh(); }
      else { setErrors(res.fieldErrors ?? {}); toast.error(t(`error.${res.error}`)); }
    });
  }
  const dup = new Set(lines.map((l) => l.product_id).filter((p, i, a) => p && a.indexOf(p) !== i));

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="card grid gap-4 p-5 md:grid-cols-3">
        <div>
          <label className="label" htmlFor="supplier">{t('supplier.supplier')} *</label>
          <select id="supplier" className="input" value={supplier} onChange={(e) => setSupplier(e.target.value)}>
            <option value="">{t('common.select')}</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {errors.supplier_id && <p className="mt-1 text-xs font-medium text-red-600">{t(errors.supplier_id)}</p>}
        </div>
        <div>
          <label className="label" htmlFor="expected">{t('po.expectedDelivery')}</label>
          <input id="expected" type="date" className="input" value={expected} onChange={(e) => setExpected(e.target.value)} />
        </div>
        <div className="md:col-span-3">
          <label className="label" htmlFor="notes">{t('common.notes')}</label>
          <textarea id="notes" rows={2} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-800">{t('po.items')}</h2>
          <button type="button" className="btn-secondary" onClick={() => setLines((l) => [...l, { product_id: '', quantity: '', unit_cost: '' }])}><Plus className="h-4 w-4" />{t('po.addProduct')}</button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50"><tr>
              <th className="th">{t('product.product')}</th><th className="th w-32">{t('po.orderedQty')}</th><th className="th w-40">{t('product.unitCost')}</th><th className="th w-40 text-right">{t('po.lineTotal')}</th><th className="th w-12" />
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="td">
                    <select aria-label={t('product.product')} className="input" value={l.product_id}
                      onChange={(e) => { const p = products.find((x) => x.id === e.target.value); update(i, { product_id: e.target.value, unit_cost: l.unit_cost || (p?.unit_cost != null ? String(p.unit_cost) : '') }); }}>
                      <option value="">{t('common.select')}</option>
                      {sorted.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                    {dup.has(l.product_id) && <p className="mt-1 text-xs font-medium text-red-600">{t('error.DUPLICATE_PRODUCT')}</p>}
                  </td>
                  <td className="td"><input aria-label={t('po.orderedQty')} type="number" min="1" step="1" className="input" value={l.quantity} onChange={(e) => update(i, { quantity: e.target.value })} /></td>
                  <td className="td"><input aria-label={t('product.unitCost')} type="number" min="0" step="0.01" className="input" value={l.unit_cost} onChange={(e) => update(i, { unit_cost: e.target.value })} /></td>
                  <td className="td text-right font-medium">{fmtCurrency(locale, (Number(l.quantity) || 0) * (Number(l.unit_cost) || 0))}</td>
                  <td className="td"><button type="button" className="btn-ghost !p-1.5 text-red-600" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : ls))} aria-label={t('common.delete')}><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3">
          <span className="text-sm font-semibold text-slate-600">{t('po.total')}</span>
          <span className="text-lg font-semibold text-slate-900">{fmtCurrency(locale, total)}</span>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={() => router.back()}>{t('common.cancel')}</button>
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? t('common.saving') : t('po.saveDraft')}</button>
      </div>
    </form>
  );
}
