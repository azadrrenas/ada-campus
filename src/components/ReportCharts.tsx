'use client';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useI18n } from '@/i18n/client';
import { fmtCurrency, fmtNumber } from '@/lib/format';

export function MovementTotalsChart({ data }: { data: { type: string; qty: number }[] }) {
  const { t, locale } = useI18n();
  const colors: Record<string, string> = { RECEIPT: '#059669', ISSUE: '#dc2626', RETURN: '#2563eb', ADJUSTMENT: '#7c3aed' };
  const d = data.map((x) => ({ ...x, label: t(`movementType.${x.type}`) }));
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={d} margin={{ left: -10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v: number) => fmtNumber(locale, v)} />
          <Bar dataKey="qty" radius={[4, 4, 0, 0]}>{d.map((x) => <Cell key={x.type} fill={colors[x.type]} />)}</Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ValueChart({ data }: { data: { name: string; value: number }[] }) {
  const { locale } = useI18n();
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 20, right: 12 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => fmtNumber(locale, v)} />
          <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v: number) => fmtCurrency(locale, v)} />
          <Bar dataKey="value" fill="#2563eb" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
