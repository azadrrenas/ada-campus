import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/en';
import { tr } from '@/i18n/tr';
import { dictionaries, makeT } from '@/i18n/dictionaries';

function walk(dir: string, out: string[] = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(f) && !p.includes('/i18n/')) out.push(p);
  }
  return out;
}
const sources = walk('src').map((p) => readFileSync(p, 'utf8'));

describe('translation coverage', () => {
  it('EN and TR define exactly the same keys', () => {
    expect(Object.keys(tr).sort()).toEqual(Object.keys(en).sort());
  });
  it('no empty translations; placeholders match between languages', () => {
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(tr[k].trim().length, k).toBeGreaterThan(0);
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
      expect(ph(tr[k]), `placeholders of ${k}`).toBe(ph(en[k]));
    }
  });
  it('every statically used t("key") exists in both dictionaries', () => {
    const used = new Set<string>();
    for (const s of sources) for (const m of s.matchAll(/\bt\(\s*['"]([A-Za-z0-9_.]+)['"]/g)) used.add(m[1]);
    for (const s of sources) for (const m of s.matchAll(/(?:successKey=|['"])((?:(?:toast|validation|error)\.[A-Za-z_]+)|adjustments\.reviewed|po\.(?:sent|cancelled))['"]/g)) used.add(m[1]);
    const missing = [...used].filter((k) => !(k in en) || !(k in tr));
    expect(missing).toEqual([]);
    expect(used.size).toBeGreaterThan(150);
  });
  it('dynamic key families are complete (enums, roles, error codes)', () => {
    const families: Record<string, string[]> = {
      movementType: ['RECEIPT', 'ISSUE', 'RETURN', 'ADJUSTMENT'],
      stockStatus: ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'],
      poStatus: ['DRAFT', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'],
      status: ['active', 'inactive'],
      review: ['APPROVED', 'FLAGGED', 'PENDING'],
      role: ['storekeeper', 'purchasing_officer', 'manager', 'admin'],
      'stock.success': ['RECEIPT', 'ISSUE', 'RETURN', 'ADJUSTMENT'],
      'stock.submit': ['RECEIPT', 'ISSUE', 'RETURN', 'ADJUSTMENT'],
      'stock.subtitle': ['RECEIPT', 'ISSUE', 'RETURN', 'ADJUSTMENT'],
      'reports.tab': ['movements', 'inventory', 'value'],
    };
    for (const [prefix, vals] of Object.entries(families)) for (const v of vals) expect(`${prefix}.${v}` in en, `${prefix}.${v}`).toBe(true);
  });
  it('every error code raised by the SQL functions has a translation', () => {
    const sql = ['0002_functions.sql', '0003_views.sql'].map((f) => readFileSync(`supabase/migrations/${f}`, 'utf8')).join('\n');
    const codes = new Set([...sql.matchAll(/raise exception '([A-Z_]+)'/g)].map((m) => m[1]));
    expect(codes.size).toBeGreaterThan(15);
    for (const c of codes) { expect(`error.${c}` in en, c).toBe(true); expect(`error.${c}` in tr, c).toBe(true); }
  });
  it('spec example messages are present in both languages', () => {
    expect(en['error.INSUFFICIENT_STOCK']).toBe('Insufficient stock at this location.');
    expect(tr['error.INSUFFICIENT_STOCK']).toBe('Bu konumda yeterli stok bulunmuyor.');
    expect(tr['error.EXCEEDS_REMAINING']).toBe('Teslim alınan miktar, kalan sipariş miktarını aşıyor.');
    expect(tr['nav.dashboard']).toBe('Kontrol Paneli');
    expect(tr['nav.receiving']).toBe('Stok Girişi');
  });
  it('t() interpolates and falls back to the key', () => {
    const t = makeT(dictionaries.tr);
    expect(t('common.pageOf', { page: 2, pages: 5 })).toBe('Sayfa 2 / 5');
    expect(t('does.not.exist')).toBe('does.not.exist');
  });
});
