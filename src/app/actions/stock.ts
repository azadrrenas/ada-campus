'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { authorize, fail, mapDbError, zInt, zOptionalText, zRequired, zUuid, zodFields, type ActionResult } from '@/lib/actions';
import type { MovementType } from '@/lib/domain';

const emptyToUndef = (v: unknown) => (v === '' || v === null ? undefined : v);
const optUuid = z.preprocess(emptyToUndef, zUuid.optional()).transform((v) => v ?? null);

const base = {
  product_id: zUuid,
  location_id: zUuid,
  quantity: zInt(1),
  reference: zOptionalText(100),
  idempotency_key: zUuid,
};

const schemas = {
  RECEIPT: z.object({
    ...base,
    supplier_id: optUuid,
    unit_cost: z.preprocess(emptyToUndef, z.coerce.number({ invalid_type_error: 'validation.number' }).min(0, 'validation.number').optional()).transform((v) => v ?? null),
    reason: zOptionalText(1000),
  }),
  ISSUE: z.object({ ...base, department: zRequired(120), reason: zOptionalText(1000) }),
  RETURN: z.object({ ...base, reason: zRequired(1000), department: zOptionalText(120) }),
  ADJUSTMENT: z.object({ ...base, direction: z.enum(['INCREASE', 'DECREASE'], { errorMap: () => ({ message: 'validation.required' }) }), reason: zRequired(1000) }),
} as const;

/** Validates on the server, checks the role, then posts through the atomic post_stock_movement RPC. */
async function postMovement(type: MovementType, formData: FormData): Promise<ActionResult<{ lowStock: boolean }>> {
  const auth = await authorize('stock.post');
  if (!auth) return fail('FORBIDDEN');
  const parsed = schemas[type].safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail('VALIDATION', zodFields(parsed.error));
  const v = parsed.data as Record<string, any>;

  const { error } = await auth.supabase.rpc('post_stock_movement', {
    p_type: type,
    p_product: v.product_id,
    p_location: v.location_id,
    p_quantity: v.quantity,
    p_direction: v.direction ?? null,
    p_reason: v.reason ?? null,
    p_reference: v.reference ?? null,
    p_department: v.department ?? null,
    p_unit_cost: v.unit_cost ?? null,
    p_idempotency_key: v.idempotency_key,
    p_supplier: v.supplier_id ?? null,
  });
  if (error) {
    const code = mapDbError(error);
    return fail(code, code === 'INSUFFICIENT_STOCK' ? { quantity: 'error.INSUFFICIENT_STOCK' } : undefined);
  }
  const { data: ps } = await auth.supabase.from('v_product_stock').select('stock_status').eq('product_id', v.product_id).maybeSingle();
  revalidatePath('/', 'layout');
  return { ok: true, data: { lowStock: ps?.stock_status !== 'IN_STOCK' } };
}

export async function receiveStock(fd: FormData) { return postMovement('RECEIPT', fd); }
export async function issueStock(fd: FormData) { return postMovement('ISSUE', fd); }
export async function returnStock(fd: FormData) { return postMovement('RETURN', fd); }
export async function adjustStock(fd: FormData) { return postMovement('ADJUSTMENT', fd); }

export async function getOnHand(productId: string, locationId: string): Promise<number | null> {
  const auth = await authorize('stock.view');
  if (!auth || !zUuid.safeParse(productId).success || !zUuid.safeParse(locationId).success) return null;
  const { data } = await auth.supabase.from('v_stock_by_location').select('on_hand').eq('product_id', productId).eq('location_id', locationId).maybeSingle();
  return data?.on_hand ?? 0;
}

export async function reviewAdjustment(movementId: string, status: 'APPROVED' | 'FLAGGED'): Promise<ActionResult> {
  const auth = await authorize('adjustment.review');
  if (!auth) return fail('FORBIDDEN');
  if (!zUuid.safeParse(movementId).success) return fail('VALIDATION');
  const { error } = await auth.supabase.rpc('review_adjustment', { p_movement: movementId, p_status: status, p_note: null });
  if (error) return fail(mapDbError(error));
  revalidatePath('/', 'layout');
  return { ok: true };
}
