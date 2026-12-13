'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useI18n } from '@/i18n/client';
import { fmtNumber } from '@/lib/format';
import { getOnHand } from '@/app/actions/stock';
import type { ActionResult } from '@/lib/actions';
import type { MovementType } from '@/lib/domain';

type Opt = { id: string; label: string };

export function StockForm({ kind, products, locations, suppliers = [], userName, action, defaultProduct }: {
  kind: MovementType;
  products: (Opt & { unit: string })[];
  locations: Opt[];
  suppliers?: Opt[];
  userName: string;
  action: (fd: FormData) => Promise<ActionResult<{ lowStock: boolean }>>;
  defaultProduct?: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formKey, setFormKey] = useState(0);
  const [key, setKey] = useState(() => crypto.randomUUID());   // idempotency key: one per submission attempt
  const [product, setProduct] = useState(defaultProduct ?? '');
  const [location, setLocation] = useState('');
  const [qty, setQty] = useState('');
  const [available, setAvailable] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => { const i = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(i); }, []);
  useEffect(() => {
    let cancelled = false;
    setAvailable(null);
    if (product && location) getOnHand(product, location).then((n) => { if (!cancelled) setAvailable(n); });
    return () => { cancelled = true; };
  }, [product, location, formKey]);

  const unit = products.find((p) => p.id === product)?.unit;
  const err = (n: string) => errors[n] && <p className="mt-1 text-xs font-medium text-red-600">{t(errors[n])}</p>;
  const overIssue = kind === 'ISSUE' && available !== null && Number(qty) > available;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set('idempotency_key', key);
    start(async () => {
      const res = await action(fd);
      if (res.ok) {
        toast.success(t(`stock.success.${kind}`));
        if (res.data?.lowStock && kind !== 'RECEIPT' && kind !== 'RETURN') toast.warning(t('stock.belowMinimum'));
        setErrors({}); setQty(''); setKey(crypto.randomUUID()); setFormKey((k) => k + 1);
        router.refresh();
      } else {
        setErrors(res.fieldErrors ?? {});
        toast.error(t(`error.${res.error}`));
      }
    });
  }

  return (
    <form key={formKey} onSubmit={submit} noValidate className="card p-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="product_id">{t('product.product')} *</label>
          <select id="product_id" name="product_id" className="input" value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="">{t('common.select')}</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          {err('product_id')}
        </div>
        <div>
          <label className="label" htmlFor="location_id">{kind === 'ISSUE' ? t('stock.sourceLocation') : t('location.location')} *</label>
          <select id="location_id" name="location_id" className="input" value={location} onChange={(e) => setLocation(e.target.value)}>
            <option value="">{t('common.select')}</option>
            {locations.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          {err('location_id')}
          {product && location && <p className="mt-1 text-xs text-slate-500">{t('stock.available')}: <b>{available === null ? '…' : `${fmtNumber(locale, available)} ${unit ?? ''}`}</b></p>}
        </div>

        {kind === 'ADJUSTMENT' && (
          <div>
            <label className="label" htmlFor="direction">{t('stock.direction')} *</label>
            <select id="direction" name="direction" className="input" defaultValue="">
              <option value="">{t('common.select')}</option>
              <option value="INCREASE">{t('stock.increase')}</option>
              <option value="DECREASE">{t('stock.decrease')}</option>
            </select>
            {err('direction')}
          </div>
        )}
        <div>
          <label className="label" htmlFor="quantity">{kind === 'RECEIPT' ? t('stock.quantityReceived') : kind === 'RETURN' ? t('stock.quantityReturned') : kind === 'ADJUSTMENT' ? t('stock.adjustmentQuantity') : t('common.quantity')} *</label>
          <input id="quantity" name="quantity" type="number" min="1" step="1" inputMode="numeric" className="input" value={qty} onChange={(e) => setQty(e.target.value)} />
          {err('quantity')}
          {overIssue && !errors.quantity && <p className="mt-1 text-xs font-medium text-amber-600">{t('error.INSUFFICIENT_STOCK')}</p>}
        </div>

        {kind === 'RECEIPT' && (<>
          <div>
            <label className="label" htmlFor="supplier_id">{t('supplier.supplier')}</label>
            <select id="supplier_id" name="supplier_id" className="input" defaultValue="">
              <option value="">—</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="unit_cost">{t('product.unitCost')}</label>
            <input id="unit_cost" name="unit_cost" type="number" min="0" step="0.01" className="input" />
            {err('unit_cost')}
          </div>
        </>)}
        {kind === 'ISSUE' && (
          <div>
            <label className="label" htmlFor="department">{t('stock.department')} *</label>
            <input id="department" name="department" className="input" placeholder={t('stock.departmentPlaceholder')} />
            {err('department')}
          </div>
        )}
        <div>
          <label className="label" htmlFor="reference">{t('common.reference')}</label>
          <input id="reference" name="reference" className="input" />
          {err('reference')}
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="reason">
            {kind === 'RECEIPT' ? t('common.notes') : kind === 'RETURN' ? t('stock.returnReason') : t('stock.reason')}{(kind === 'RETURN' || kind === 'ADJUSTMENT') && ' *'}
          </label>
          <textarea id="reason" name="reason" rows={2} className="input" />
          {err('reason')}
        </div>
        <div>
          <label className="label">{t('stock.responsibleUser')}</label>
          <input className="input" value={userName} readOnly disabled />
        </div>
        <div>
          <label className="label">{t('common.dateTime')}</label>
          <input className="input" disabled value={new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(now)} readOnly />
          <p className="mt-1 text-xs text-slate-400">{t('stock.timestampHint')}</p>
        </div>
      </div>
      <div className="mt-6 flex justify-end">
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? t('common.saving') : t(`stock.submit.${kind}`)}</button>
      </div>
    </form>
  );
}
