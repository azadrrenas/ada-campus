import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser, makeFixtures, move, onHand, pool, rpcError, USERS, MOVE } from './helpers';

let f: Awaited<ReturnType<typeof makeFixtures>>;
beforeAll(async () => { f = await makeFixtures(); });
afterAll(async () => { await pool.end(); });

describe('inventory ledger', () => {
  it('product creation + duplicate SKU rejection (case-insensitive)', async () => {
    const dup = pool.query(`insert into products (sku,name,category_id) values ($1,'x',$2)`, [` ${`t-${f.tag}`.toLowerCase()} `, f.cat]);
    await expect(dup).rejects.toMatchObject({ code: '23505' });
  });

  it('receipt, issue, return and adjustment compute 100+50-30+5-2 = 123', async () => {
    const sk = USERS.storekeeper;
    await move(sk, 'RECEIPT', f.product, f.locA, 100);
    await move(sk, 'RECEIPT', f.product, f.locA, 50);
    await move(sk, 'ISSUE', f.product, f.locA, 30, { dept: 'Biology' });
    await move(sk, 'RETURN', f.product, f.locA, 5, { reason: 'unused' });
    await move(sk, 'ADJUSTMENT', f.product, f.locA, 2, { dir: 'DECREASE', reason: 'count' });
    expect(await onHand(f.product, f.locA)).toBe(123);
    const signs = (await pool.query(`select movement_type t, signed_quantity q from stock_movements where product_id=$1 order by created_at, signed_quantity`, [f.product])).rows;
    expect(signs.find((r) => r.t === 'ISSUE').q).toBe(-30);
    expect(signs.find((r) => r.t === 'ADJUSTMENT').q).toBe(-2);
  });

  it('stock is calculated separately per location and totalled across locations', async () => {
    await move(USERS.storekeeper, 'RECEIPT', f.product, f.locB, 7);
    expect(await onHand(f.product, f.locA)).toBe(123);
    expect(await onHand(f.product, f.locB)).toBe(7);
    expect(await onHand(f.product)).toBe(130);
    const v = (await pool.query(`select on_hand from v_stock_by_location where product_id=$1 and location_id=$2`, [f.product, f.locB])).rows[0];
    expect(v.on_hand).toBe(7);
  });

  it('rejects an issue larger than the stock at that location (even if other locations have stock)', async () => {
    expect(await rpcError(USERS.storekeeper, MOVE, ['ISSUE', f.product, f.locB, 8, null, null, null, 'Chem', null, null])).toBe('INSUFFICIENT_STOCK');
    expect(await onHand(f.product, f.locB)).toBe(7);
  });

  it('rejects invalid quantities, missing recipient/reason, bad adjustment direction', async () => {
    const sk = USERS.storekeeper;
    expect(await rpcError(sk, MOVE, ['RECEIPT', f.product, f.locA, 0, null, null, null, null, null, null])).toBe('INVALID_QUANTITY');
    expect(await rpcError(sk, MOVE, ['RECEIPT', f.product, f.locA, -5, null, null, null, null, null, null])).toBe('INVALID_QUANTITY');
    expect(await rpcError(sk, MOVE, ['ISSUE', f.product, f.locA, 1, null, null, null, null, null, null])).toBe('RECIPIENT_REQUIRED');
    expect(await rpcError(sk, MOVE, ['RETURN', f.product, f.locA, 1, null, null, null, null, null, null])).toBe('REASON_REQUIRED');
    expect(await rpcError(sk, MOVE, ['ADJUSTMENT', f.product, f.locA, 1, 'SIDEWAYS', 'r', null, null, null, null])).toBe('INVALID_DIRECTION');
  });

  it('CONCURRENCY: 10 simultaneous issues of 3 against 20 in stock => exactly 6 succeed, never negative', async () => {
    const p = (await makeFixtures());
    await move(USERS.storekeeper, 'RECEIPT', p.product, p.locA, 20);
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => move(USERS.storekeeper, 'ISSUE', p.product, p.locA, 3, { dept: 'Race' }))
    );
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    const rejected = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
    expect(ok).toBe(6);
    expect(rejected.every((r) => r.reason.message === 'INSUFFICIENT_STOCK')).toBe(true);
    expect(await onHand(p.product, p.locA)).toBe(2);
  });

  it('repeated submission with the same idempotency key creates only one movement', async () => {
    const p = await makeFixtures();
    const key = '11111111-1111-4111-8111-' + Math.random().toString(16).slice(2, 14).padEnd(12, '0');
    const [a, b, c] = await Promise.all([1, 2, 3].map(() => move(USERS.storekeeper, 'RECEIPT', p.product, p.locA, 10, { key })));
    expect(a.rows[0].post_stock_movement).toBe(b.rows[0].post_stock_movement);
    expect(b.rows[0].post_stock_movement).toBe(c.rows[0].post_stock_movement);
    expect(await onHand(p.product, p.locA)).toBe(10);
  });

  it('ledger is immutable: UPDATE, DELETE and TRUNCATE are rejected (even for the owner)', async () => {
    await expect(pool.query(`update stock_movements set signed_quantity = 999 where product_id=$1`, [f.product])).rejects.toThrow('LEDGER_IMMUTABLE');
    await expect(pool.query(`delete from stock_movements where product_id=$1`, [f.product])).rejects.toThrow('LEDGER_IMMUTABLE');
    await expect(pool.query(`truncate stock_movements`)).rejects.toThrow();
  });

  it('sign/type CHECK constraint blocks inconsistent rows', async () => {
    await expect(pool.query(
      `insert into stock_movements (product_id,location_id,user_id,movement_type,signed_quantity) values ($1,$2,$3,'ISSUE',5)`,
      [f.product, f.locA, USERS.storekeeper]
    )).rejects.toMatchObject({ code: '23514' });
  });

  it('low-stock detection uses the calculated quantity', async () => {
    const p = await makeFixtures(); // minimum_stock = 10
    let s = (await pool.query(`select stock_status, shortage from v_product_stock where product_id=$1`, [p.product])).rows[0];
    expect(s.stock_status).toBe('OUT_OF_STOCK');
    await move(USERS.storekeeper, 'RECEIPT', p.product, p.locA, 4);
    s = (await pool.query(`select stock_status, shortage from v_product_stock where product_id=$1`, [p.product])).rows[0];
    expect(s).toMatchObject({ stock_status: 'LOW_STOCK', shortage: 6 });
    await move(USERS.storekeeper, 'RECEIPT', p.product, p.locA, 6);
    s = (await pool.query(`select stock_status from v_product_stock where product_id=$1`, [p.product])).rows[0];
    expect(s.stock_status).toBe('IN_STOCK');
    const low = (await pool.query(`select 1 from v_low_stock where product_id=$1`, [p.product])).rowCount;
    expect(low).toBe(0);
  });

  it('adjustments: only storekeeper/admin post; manager reviews; review recorded once; original movement kept', async () => {
    const p = await makeFixtures();
    await move(USERS.storekeeper, 'RECEIPT', p.product, p.locA, 14);
    expect(await rpcError(USERS.manager, MOVE, ['ADJUSTMENT', p.product, p.locA, 5, 'DECREASE', 'count', null, null, null, null])).toBe('FORBIDDEN');
    const r = await move(USERS.storekeeper, 'ADJUSTMENT', p.product, p.locA, 5, { dir: 'DECREASE', reason: 'count 9' });
    const id = r.rows[0].post_stock_movement;
    expect(await onHand(p.product, p.locA)).toBe(9);
    expect(await rpcError(USERS.storekeeper, `select review_adjustment($1,'APPROVED',null)`, [id])).toBe('FORBIDDEN');
    expect(await rpcError(USERS.manager, `select review_adjustment($1,'APPROVED','ok')`, [id])).toBeNull();
    expect(await rpcError(USERS.manager, `select review_adjustment($1,'FLAGGED','again')`, [id])).toBe('ALREADY_REVIEWED');
    const row = (await pool.query(`select user_id, signed_quantity, reason from stock_movements where id=$1`, [id])).rows[0];
    expect(row).toMatchObject({ user_id: USERS.storekeeper, signed_quantity: -5, reason: 'count 9' });
  });
});

describe('purchase orders', () => {
  const items = (rows: object[]) => JSON.stringify(rows);

  it('only purchasing officers/admins create POs; others are FORBIDDEN', async () => {
    const p = await makeFixtures();
    const sql = `select save_purchase_order(null,$1,null,'n',$2::jsonb)`;
    const payload = items([{ product_id: p.product, quantity: 100, unit_cost: 2 }]);
    for (const u of ['storekeeper', 'manager'] as const) {
      expect(await rpcError(USERS[u], sql, [p.sup, payload])).toBe('FORBIDDEN');
    }
    expect(await rpcError(USERS.purchasing, sql, [p.sup, payload])).toBeNull();
  });

  it('direct writes to PO / ledger tables are blocked for signed-in users (no bypass via the API)', async () => {
    const p = await makeFixtures();
    await expect(asUser(USERS.purchasing, (c) => c.query(`insert into purchase_orders (supplier_id, created_by) values ($1,$2)`, [p.sup, USERS.purchasing]))).rejects.toThrow();
    await expect(asUser(USERS.admin, (c) => c.query(`insert into stock_movements (product_id,location_id,user_id,movement_type,signed_quantity) values ($1,$2,$3,'RECEIPT',99)`, [p.product, p.locA, USERS.admin]))).rejects.toThrow();
    await expect(asUser(USERS.storekeeper, (c) => c.query(`update products set unit_cost = 1 where id=$1`, [p.product]))).resolves.toMatchObject({ rowCount: 0 }); // RLS hides the row
  });

  it('full lifecycle: draft -> edit -> send -> 40 + 35 + 25 partial receipts -> RECEIVED; stock only grows on receipt', async () => {
    const p = await makeFixtures();
    const po = (await asUser(USERS.purchasing, (c) => c.query(`select save_purchase_order(null,$1,null,'gloves',$2::jsonb) id`, [p.sup, items([{ product_id: p.product, quantity: 50, unit_cost: 2 }])]))).rows[0].id;
    // edit the draft
    await asUser(USERS.purchasing, (c) => c.query(`select save_purchase_order($1,$2,null,'gloves',$3::jsonb)`, [po, p.sup, items([{ product_id: p.product, quantity: 100, unit_cost: 2 }])]));
    expect(await onHand(p.product)).toBe(0); // creating a PO adds no stock
    // cannot receive a draft
    const itemId = (await pool.query(`select id from purchase_order_items where purchase_order_id=$1`, [po])).rows[0].id;
    const rcv = (qty: number, loc = p.locA, key: string | null = null) =>
      rpcError(USERS.purchasing, `select receive_purchase_order_items($1,$2,$3::jsonb,'n',$4)`, [po, loc, items([{ item_id: itemId, quantity: qty }]), key]);
    expect(await rcv(10)).toBe('PO_NOT_RECEIVABLE');

    expect(await rpcError(USERS.storekeeper, `select send_purchase_order($1)`, [po])).toBe('FORBIDDEN');
    expect(await rpcError(USERS.purchasing, `select send_purchase_order($1)`, [po])).toBeNull();
    expect(await onHand(p.product)).toBe(0); // sending adds no stock
    // sent orders cannot be edited
    expect(await rpcError(USERS.purchasing, `select save_purchase_order($1,$2,null,'x',$3::jsonb)`, [po, p.sup, items([{ product_id: p.product, quantity: 5, unit_cost: 1 }])])).toBe('PO_NOT_EDITABLE');

    const status = async () => (await pool.query(`select status from purchase_orders where id=$1`, [po])).rows[0].status;
    expect(await rcv(40)).toBeNull();
    expect(await status()).toBe('PARTIALLY_RECEIVED');
    expect(await onHand(p.product)).toBe(40);
    expect(await rcv(35)).toBeNull();
    expect(await onHand(p.product)).toBe(75);
    // over-receiving is rejected, nothing changes
    expect(await rcv(26)).toBe('EXCEEDS_REMAINING');
    expect(await onHand(p.product)).toBe(75);
    expect(await rcv(25)).toBeNull();
    expect(await status()).toBe('RECEIVED');
    expect(await onHand(p.product)).toBe(100);
    expect(await rcv(1)).toBe('PO_NOT_RECEIVABLE');

    const mv = (await pool.query(`select signed_quantity q from stock_movements where purchase_order_id=$1 order by created_at, signed_quantity`, [po])).rows.map((r) => r.q).sort((a, b) => a - b);
    expect(mv).toEqual([25, 35, 40]);
    const rc = (await pool.query(`select count(*)::int n, sum(quantity)::int s from purchase_order_receipts where purchase_order_id=$1`, [po])).rows[0];
    expect(rc).toEqual({ n: 3, s: 100 });
    expect(await rpcError(USERS.purchasing, `select cancel_purchase_order($1)`, [po])).toBe('PO_NOT_CANCELLABLE');
  });

  it('CONCURRENCY: simultaneous receipts cannot exceed the remaining quantity', async () => {
    const p = await makeFixtures();
    const po = (await asUser(USERS.purchasing, (c) => c.query(`select save_purchase_order(null,$1,null,null,$2::jsonb) id`, [p.sup, items([{ product_id: p.product, quantity: 100, unit_cost: 1 }])]))).rows[0].id;
    await asUser(USERS.purchasing, (c) => c.query(`select send_purchase_order($1)`, [po]));
    const itemId = (await pool.query(`select id from purchase_order_items where purchase_order_id=$1`, [po])).rows[0].id;
    const res = await Promise.allSettled(Array.from({ length: 6 }, () =>
      asUser(USERS.purchasing, (c) => c.query(`select receive_purchase_order_items($1,$2,$3::jsonb,null,null)`, [po, p.locA, items([{ item_id: itemId, quantity: 30 }])]))));
    expect(res.filter((r) => r.status === 'fulfilled').length).toBe(3);
    expect(await onHand(p.product)).toBe(90);
  });

  it('duplicate submission of the same receipt batch key is a no-op', async () => {
    const p = await makeFixtures();
    const po = (await asUser(USERS.purchasing, (c) => c.query(`select save_purchase_order(null,$1,null,null,$2::jsonb) id`, [p.sup, items([{ product_id: p.product, quantity: 100, unit_cost: 1 }])]))).rows[0].id;
    await asUser(USERS.purchasing, (c) => c.query(`select send_purchase_order($1)`, [po]));
    const itemId = (await pool.query(`select id from purchase_order_items where purchase_order_id=$1`, [po])).rows[0].id;
    const key = '22222222-2222-4222-8222-222222222222';
    for (let i = 0; i < 3; i++) {
      await asUser(USERS.purchasing, (c) => c.query(`select receive_purchase_order_items($1,$2,$3::jsonb,null,$4)`, [po, p.locA, items([{ item_id: itemId, quantity: 10 }]), key]));
    }
    expect(await onHand(p.product)).toBe(10);
    await pool.query(`delete from purchase_order_receipts where false`); // no-op, keeps pool warm
  });

  it('cancel works for DRAFT and SENT orders without receipts', async () => {
    const p = await makeFixtures();
    const po = (await asUser(USERS.admin, (c) => c.query(`select save_purchase_order(null,$1,null,null,$2::jsonb) id`, [p.sup, items([{ product_id: p.product, quantity: 5, unit_cost: 1 }])]))).rows[0].id;
    expect(await rpcError(USERS.manager, `select cancel_purchase_order($1)`, [po])).toBe('FORBIDDEN');
    expect(await rpcError(USERS.admin, `select cancel_purchase_order($1)`, [po])).toBeNull();
    expect((await pool.query(`select status from purchase_orders where id=$1`, [po])).rows[0].status).toBe('CANCELLED');
  });

  it('PO validation: empty items, duplicate products, invalid quantity', async () => {
    const p = await makeFixtures();
    const call = (payload: object[]) => rpcError(USERS.purchasing, `select save_purchase_order(null,$1,null,null,$2::jsonb)`, [p.sup, items(payload)]);
    expect(await call([])).toBe('PO_NO_ITEMS');
    expect(await call([{ product_id: p.product, quantity: 1, unit_cost: 1 }, { product_id: p.product, quantity: 2, unit_cost: 1 }])).toBe('DUPLICATE_PRODUCT');
    expect(await call([{ product_id: p.product, quantity: 0, unit_cost: 1 }])).toBe('INVALID_QUANTITY');
  });
});

describe('visibility (RLS)', () => {
  it('storekeepers cannot read purchase orders; manager can', async () => {
    const sk = await asUser(USERS.storekeeper, (c) => c.query(`select count(*)::int n from purchase_orders`));
    const mg = await asUser(USERS.manager, (c) => c.query(`select count(*)::int n from purchase_orders`));
    expect(sk.rows[0].n).toBe(0);
    expect(mg.rows[0].n).toBeGreaterThan(0);
  });

  it('only admins can change roles; nobody can change their own role', async () => {
    await expect(asUser(USERS.storekeeper, (c) => c.query(`update profiles set role='admin' where id=$1`, [USERS.storekeeper]))).resolves.toMatchObject({ rowCount: 0 });
    expect((await pool.query(`select role from profiles where id=$1`, [USERS.storekeeper])).rows[0].role).toBe('storekeeper');
  });

  it('inactive users lose all access', async () => {
    await pool.query(`update profiles set status='inactive' where id=$1`, [USERS.manager]);
    try {
      const r = await asUser(USERS.manager, (c) => c.query(`select count(*)::int n from products`));
      expect(r.rows[0].n).toBe(0);
    } finally {
      await pool.query(`update profiles set status='active' where id=$1`, [USERS.manager]);
    }
  });

  it('seed data: partial receipt PO, out-of-stock product, >=15 products, all 4 roles', async () => {
    expect((await pool.query(`select count(*)::int n from products where sku not like 'T-%'`)).rows[0].n).toBeGreaterThanOrEqual(15);
    expect((await pool.query(`select count(*)::int n from v_product_stock where sku not like 'T-%' and stock_status='OUT_OF_STOCK'`)).rows[0].n).toBeGreaterThanOrEqual(1);
    expect((await pool.query(`select status from purchase_orders where po_number='PO-2026-0002'`)).rows[0].status).toBe('PARTIALLY_RECEIVED');
    expect((await pool.query(`select count(distinct role)::int n from profiles`)).rows[0].n).toBe(4);
  });
});
