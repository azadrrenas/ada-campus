import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentProfile } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getLocale } from '@/i18n/server';
import { dictionaries, makeT } from '@/i18n/dictionaries';
import { inventoryReport, movementQuery, toCsv, type ReportFilters } from '@/lib/reports';

export const dynamic = 'force-dynamic';

/** CSV export; the same server-side permission check as the Reports page. */
export async function GET(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) return new NextResponse('Unauthorized', { status: 401 });
  if (!can(profile.role, 'reports.view')) return new NextResponse('Forbidden', { status: 403 });

  const t = makeT(dictionaries[await getLocale()]);
  const q = req.nextUrl.searchParams;
  const f: ReportFilters = { from: q.get('from') || undefined, to: q.get('to') || undefined, product: q.get('product') || undefined, category: q.get('category') || undefined, location: q.get('location') || undefined, type: q.get('type') || undefined };
  const tab = q.get('tab') ?? 'movements';
  const supabase = await createSupabase();
  let csv: string;

  if (tab === 'movements') {
    const rows: unknown[][] = [];
    for (let from = 0; from < 20000; from += 1000) {       // page through PostgREST's 1000-row cap
      const { data } = await movementQuery(supabase, f, false).range(from, from + 999);
      for (const r of (data ?? []) as any[]) rows.push([r.created_at, r.products.sku, r.products.name, r.products.categories?.name, t(`movementType.${r.movement_type}`), r.signed_quantity, r.locations?.name, r.profiles?.name, r.reference, r.department, r.reason]);
      if ((data?.length ?? 0) < 1000) break;
    }
    csv = toCsv([t('common.dateTime'), t('product.sku'), t('product.product'), t('category.category'), t('movements.type'), t('common.quantity'), t('location.location'), t('common.user'), t('common.reference'), t('stock.department'), t('movements.reasonNotes')], rows);
  } else {
    const { rows, locations } = await inventoryReport(supabase, f.to);
    const list = f.category ? rows.filter((r) => r.categoryId === f.category) : rows;
    if (tab === 'inventory') {
      csv = toCsv([t('product.sku'), t('product.product'), t('category.category'), t('supplier.supplier'), ...locations.map((l) => l.name), t('reports.totalQuantity'), t('product.minimumStock'), t('common.stockStatus')],
        list.map((r) => [r.sku, r.name, r.category, r.supplier, ...locations.map((l) => r.byLocation[l.id] ?? 0), r.total, r.minimum, t(`stockStatus.${r.status}`)]));
    } else {
      csv = toCsv([t('product.sku'), t('product.product'), t('category.category'), t('reports.totalQuantity'), t('product.unitCost'), t('reports.stockValue')],
        list.map((r) => [r.sku, r.name, r.category, r.total, r.unitCost ?? '', r.value.toFixed(2)]));
    }
  }
  return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="ada-${tab}-report.csv"`, 'Cache-Control': 'no-store' } });
}
