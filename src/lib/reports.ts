import type { SupabaseClient } from '@supabase/supabase-js';
import { stockStatus } from '@/lib/domain';

export type ReportFilters = { from?: string; to?: string; product?: string; category?: string; location?: string; type?: string };

const dayAfter = (d: string) => new Date(new Date(`${d}T00:00:00Z`).getTime() + 86400000).toISOString();

export async function movementSummary(sb: SupabaseClient, f: ReportFilters) {
  const { data } = await sb.rpc('rpc_movement_summary', {
    p_from: f.from || null, p_to: f.to || null, p_product: f.product || null, p_category: f.category || null, p_location: f.location || null, p_type: f.type || null,
  }).single();
  const d = (data ?? {}) as Record<string, number>;
  return { receipts: Number(d.receipts ?? 0), issues: Number(d.issues ?? 0), returns: Number(d.returns ?? 0), adjustments: Number(d.adjustments ?? 0), net: Number(d.net ?? 0), count: Number(d.movement_count ?? 0) };
}

export function movementQuery(sb: SupabaseClient, f: ReportFilters, withCount = true) {
  let q = sb.from('stock_movements').select(
    'id,created_at,movement_type,signed_quantity,reference,reason,department,products!inner(sku,name,category_id,categories(name)),locations(name),profiles(name)',
    withCount ? { count: 'exact' } : undefined);
  if (f.from) q = q.gte('created_at', `${f.from}T00:00:00`);
  if (f.to) q = q.lt('created_at', dayAfter(f.to));
  if (f.product) q = q.eq('product_id', f.product);
  if (f.category) q = q.eq('products.category_id', f.category);
  if (f.location) q = q.eq('location_id', f.location);
  if (f.type) q = q.eq('movement_type', f.type);
  return q.order('created_at', { ascending: false });
}

export type InventoryRow = {
  id: string; sku: string; name: string; category: string; categoryId: string; supplier: string; unitCost: number | null;
  minimum: number; byLocation: Record<string, number>; total: number; status: string; value: number;
};

/** Quantities as of the end of `asOf` (default: now), always recomputed from the ledger. */
export async function inventoryReport(sb: SupabaseClient, asOf?: string) {
  const [{ data: products }, { data: stock }, { data: locations }] = await Promise.all([
    sb.from('products').select('id,sku,name,minimum_stock,unit_cost,category_id,categories(name),suppliers(name)').eq('status', 'active').order('name').limit(1000),
    sb.rpc('rpc_stock_as_of', { p_date: asOf || null }).limit(5000),
    sb.from('locations').select('id,name').order('name'),
  ]);
  const per = new Map<string, Record<string, number>>();
  for (const r of (stock ?? []) as { product_id: string; location_id: string; on_hand: number }[]) {
    const m = per.get(r.product_id) ?? {};
    m[r.location_id] = Number(r.on_hand);
    per.set(r.product_id, m);
  }
  const rows: InventoryRow[] = ((products ?? []) as any[]).map((p) => {
    const byLocation = per.get(p.id) ?? {};
    const total = Object.values(byLocation).reduce((a, b) => a + b, 0);
    return {
      id: p.id, sku: p.sku, name: p.name, category: p.categories?.name ?? '', categoryId: p.category_id, supplier: p.suppliers?.name ?? '',
      unitCost: p.unit_cost, minimum: p.minimum_stock, byLocation, total, status: stockStatus(total, p.minimum_stock), value: total * Number(p.unit_cost ?? 0),
    };
  });
  return { rows, locations: (locations ?? []) as { id: string; name: string }[] };
}

export function valueByCategory(rows: InventoryRow[]) {
  const m = new Map<string, { name: string; value: number; units: number }>();
  for (const r of rows) {
    const c = m.get(r.categoryId) ?? { name: r.category, value: 0, units: 0 };
    c.value += r.value; c.units += r.total; m.set(r.categoryId, c);
  }
  return [...m.values()].sort((a, b) => b.value - a.value);
}

export const csvEscape = (v: unknown) => {
  const s = v == null ? '' : String(v);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;          // neutralise spreadsheet formula injection
  return /[",\n;]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
export const toCsv = (header: string[], rows: unknown[][]) => '﻿' + [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\r\n');
