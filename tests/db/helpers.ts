import { Pool, PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgresql://postgres@localhost:54329/ada',
  host: process.env.DATABASE_URL ? undefined : '/tmp/pgtest',
  port: process.env.DATABASE_URL ? undefined : 54329,
  database: process.env.DATABASE_URL ? undefined : 'ada',
  max: 12,
});

// Seeded demo users (see supabase/seed.sql)
export const USERS = {
  storekeeper: '00000000-0000-0000-0000-0000000000a1',
  purchasing: '00000000-0000-0000-0000-0000000000a2',
  manager: '00000000-0000-0000-0000-0000000000a3',
  admin: '00000000-0000-0000-0000-0000000000a4',
} as const;

/** Run `fn` as an authenticated Supabase user (RLS + RPC role checks apply). */
export async function asUser<T>(uid: string, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: 'authenticated' })]);
    await c.query('set local role authenticated');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}

/** Run an RPC and return its error code (the exception message) or null. */
export async function rpcError(uid: string, sql: string, params: unknown[] = []): Promise<string | null> {
  try {
    await asUser(uid, (c) => c.query(sql, params));
    return null;
  } catch (e: any) {
    return e.message as string;
  }
}

export async function makeFixtures() {
  const tag = randomUUID().slice(0, 8);
  const cat = (await pool.query(`select id from categories limit 1`)).rows[0].id;
  const sup = (await pool.query(`select id from suppliers limit 1`)).rows[0].id;
  const product = (await pool.query(
    `insert into products (sku, name, category_id, supplier_id, minimum_stock, unit_cost) values ($1,$2,$3,$4,10,2.5) returning id`,
    [`T-${tag}`, `Test ${tag}`, cat, sup]
  )).rows[0].id as string;
  const locA = (await pool.query(`insert into locations (name) values ($1) returning id`, [`LocA-${tag}`])).rows[0].id as string;
  const locB = (await pool.query(`insert into locations (name) values ($1) returning id`, [`LocB-${tag}`])).rows[0].id as string;
  return { tag, cat, sup, product, locA, locB };
}

export const MOVE = `select post_stock_movement($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`;
export function move(uid: string, type: string, product: string, loc: string, qty: number, opts: { dir?: string | null; reason?: string | null; dept?: string | null; key?: string | null } = {}) {
  return asUser(uid, (c) => c.query(MOVE, [type, product, loc, qty, opts.dir ?? null, opts.reason ?? null, 'REF', opts.dept ?? null, null, opts.key ?? null]));
}

export async function onHand(product: string, loc?: string): Promise<number> {
  const r = loc
    ? await pool.query(`select coalesce(sum(signed_quantity),0)::int n from stock_movements where product_id=$1 and location_id=$2`, [product, loc])
    : await pool.query(`select total_on_hand n from v_product_stock where product_id=$1`, [product]);
  return r.rows[0].n;
}
