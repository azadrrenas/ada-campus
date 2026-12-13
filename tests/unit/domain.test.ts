import { describe, expect, it } from 'vitest';
import { onHand, poStatusAfterReceipt, signedQuantity, stockStatus } from '@/lib/domain';
import { can, PERMISSIONS, ROLES } from '@/lib/permissions';
import { csvEscape, toCsv } from '@/lib/reports';
import { mapDbError } from '@/lib/actions';
import { fmtCurrency, fmtDate, fmtNumber } from '@/lib/format';

describe('signed quantity & stock calculation', () => {
  it('uses +/- consistently: 100 + 50 - 30 + 5 - 2 = 123', () => {
    const q = [signedQuantity('RECEIPT', 100), signedQuantity('RECEIPT', 50), signedQuantity('ISSUE', 30), signedQuantity('RETURN', 5), signedQuantity('ADJUSTMENT', 2, 'DECREASE')];
    expect(q).toEqual([100, 50, -30, 5, -2]);
    expect(onHand(q)).toBe(123);
  });
  it('rejects zero / negative / fractional quantities and bad adjustment direction', () => {
    expect(() => signedQuantity('RECEIPT', 0)).toThrow('INVALID_QUANTITY');
    expect(() => signedQuantity('ISSUE', -1)).toThrow('INVALID_QUANTITY');
    expect(() => signedQuantity('ISSUE', 1.5)).toThrow('INVALID_QUANTITY');
    expect(() => signedQuantity('ADJUSTMENT', 1)).toThrow('INVALID_DIRECTION');
  });
  it('low-stock detection', () => {
    expect(stockStatus(0, 10)).toBe('OUT_OF_STOCK');
    expect(stockStatus(9, 10)).toBe('LOW_STOCK');
    expect(stockStatus(10, 10)).toBe('IN_STOCK');
  });
  it('PO status after receipts (40 + 35 + 25 of 100)', () => {
    expect(poStatusAfterReceipt([{ ordered: 100, received: 0 }])).toBe('SENT');
    expect(poStatusAfterReceipt([{ ordered: 100, received: 40 }])).toBe('PARTIALLY_RECEIVED');
    expect(poStatusAfterReceipt([{ ordered: 100, received: 75 }])).toBe('PARTIALLY_RECEIVED');
    expect(poStatusAfterReceipt([{ ordered: 100, received: 100 }])).toBe('RECEIVED');
  });
});

describe('permission matrix', () => {
  it('only purchasing officers and admins manage purchase orders', () => {
    expect(ROLES.filter((r) => can(r, 'po.manage'))).toEqual(['purchasing_officer', 'admin']);
  });
  it('storekeepers cannot see purchase orders; managers are read-focused', () => {
    expect(can('storekeeper', 'po.view')).toBe(false);
    expect(can('manager', 'po.manage')).toBe(false);
    expect(can('manager', 'stock.post')).toBe(false);
    expect(can('manager', 'adjustment.review')).toBe(true);
    expect(can('storekeeper', 'stock.post')).toBe(true);
  });
  it('only admins manage users; unknown role is denied', () => {
    expect(ROLES.filter((r) => can(r, 'users.manage'))).toEqual(['admin']);
    expect(can(null, 'dashboard.view')).toBe(false);
    expect(Object.keys(PERMISSIONS).length).toBeGreaterThan(5);
  });
});

describe('error mapping & csv safety', () => {
  it('maps DB errors to language-neutral codes', () => {
    expect(mapDbError({ message: 'INSUFFICIENT_STOCK' })).toBe('INSUFFICIENT_STOCK');
    expect(mapDbError({ code: '23505', message: 'duplicate key value violates unique constraint "products_sku_uq"' })).toBe('SKU_EXISTS');
    expect(mapDbError({ code: '42501', message: 'new row violates row-level security policy' })).toBe('FORBIDDEN');
    expect(mapDbError({ code: 'XX000', message: 'boom' })).toBe('UNKNOWN');
  });
  it('escapes CSV and neutralises formula injection', () => {
    expect(csvEscape('a,b')).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(toCsv(['a'], [[1]])).toBe('﻿a\r\n1');
  });
});

describe('locale formatting', () => {
  it('numbers, currency and dates follow the language', () => {
    expect(fmtNumber('en', 1234567.5)).toBe('1,234,567.5');
    expect(fmtNumber('tr', 1234567.5)).toBe('1.234.567,5');
    expect(fmtCurrency('en', 1500)).toContain('1,500.00');
    expect(fmtCurrency('tr', 1500)).toContain('1.500,00');
    expect(fmtDate('en', '2026-03-05T12:00:00Z')).not.toBe(fmtDate('tr', '2026-03-05T12:00:00Z'));
  });
});
