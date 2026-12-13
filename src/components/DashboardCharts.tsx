'use client';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useI18n } from '@/i18n/client';
import { fmtNumber } from '@/lib/format';

const C = { receipts: '#059669', issues: '#dc2626', returns: '#2563eb', adjustments: '#7c3aed' };
const PIE = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d'];

type Daily = { day: string; receipts: number; issues: number; returns: number; adjustments: number };

function ChartCard({ title, children, empty }: { title: string; children: React.ReactNode; empty?: boolean }) {
  const { t } = useI18n();
  return (
    <section className="card">
      <div className="border-b border-slate-100 px-5 py-3"><h2 className="text-sm font-semibold text-slate-800">{title}</h2></div>
      <div className="h-72 p-4">{empty ? <p className="flex h-full items-center justify-center text-sm text-slate-400">{t('common.noData')}</p> : children}</div>
    </section>
  );
}

export function DashboardCharts({ daily, categories, lowest }: {
  daily: Daily[];
  categories: { name: string; units: number }[];
  lowest: { name: string; stock: number; minimum: number }[];
}) {
  const { t, locale } = useI18n();
  const short = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(locale === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short' });
  const fmt = (v: number) => fmtNumber(locale, v);

  // weekly buckets (7 days each) for receiving vs issuing
  const weekly: { label: string; receipts: number; issues: number }[] = [];
  for (let i = 0; i < daily.length; i += 7) {
    const chunk = daily.slice(i, i + 7);
    weekly.push({ label: `${short(chunk[0].day)}`, receipts: chunk.reduce((a, d) => a + d.receipts, 0), issues: chunk.reduce((a, d) => a + d.issues, 0) });
  }
  const hasMovements = daily.some((d) => d.receipts || d.issues || d.returns || d.adjustments);
  const label = (k: keyof typeof C) => t(`movementType.${k === 'receipts' ? 'RECEIPT' : k === 'issues' ? 'ISSUE' : k === 'returns' ? 'RETURN' : 'ADJUSTMENT'}`);

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <ChartCard title={t('dashboard.movementsOverTime')} empty={!hasMovements}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={daily.map((d) => ({ ...d, label: short(d.day) }))} margin={{ left: -10, right: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={24} />
            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip formatter={(v: number, n: string) => [fmt(v), label(n as keyof typeof C)]} />
            <Legend formatter={(n) => label(n as keyof typeof C)} />
            {(Object.keys(C) as (keyof typeof C)[]).map((k) => <Line key={k} type="monotone" dataKey={k} stroke={C[k]} strokeWidth={2} dot={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title={t('dashboard.receivingVsIssuing')} empty={!hasMovements}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weekly} margin={{ left: -10, right: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip formatter={(v: number, n: string) => [fmt(v), label(n as keyof typeof C)]} />
            <Legend formatter={(n) => label(n as keyof typeof C)} />
            <Bar dataKey="receipts" fill={C.receipts} radius={[4, 4, 0, 0]} />
            <Bar dataKey="issues" fill={C.issues} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title={t('dashboard.stockByCategory')} empty={!categories.some((c) => c.units > 0)}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={categories.filter((c) => c.units > 0)} dataKey="units" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
              {categories.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
            </Pie>
            <Tooltip formatter={(v: number) => fmt(v)} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title={t('dashboard.lowestStock')} empty={!lowest.length}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={lowest} layout="vertical" margin={{ left: 20, right: 12 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v: number, n: string) => [fmt(v), n === 'stock' ? t('product.currentStock') : t('product.minimumStock')]} />
            <Legend formatter={(n) => (n === 'stock' ? t('product.currentStock') : t('product.minimumStock'))} />
            <Bar dataKey="stock" fill="#d97706" radius={[0, 4, 4, 0]} />
            <Bar dataKey="minimum" fill="#cbd5e1" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
