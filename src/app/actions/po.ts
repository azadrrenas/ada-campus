'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { authorize, fail, mapDbError, zInt, zOptionalText, zUuid, type ActionResult } from '@/lib/actions';

const poSchema = z.object({
  id: zUuid.nullable().optional(),
  supplier_id: zUuid,
  expected_delivery_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'validation.date').nullable().optional().or(z.literal('').transform(() => null)),
  notes: zOptionalText(2000),
  items: z.array(z.object({
    product_id: zUuid,
    quantity: zInt(1),
    unit_cost: z.coerce.number({ invalid_type_error: 'validation.number' }).min(0, 'validation.number').max(99999999, 'validation.number'),
  })).min(1, 'validation.noItems').max(200),
});
type PoPayload = z.input<typeof poSchema>;

export async function savePurchaseOrder(payload: PoPayload): Promise<ActionResult<{ id: string }>> {
  const auth = await authorize('po.manage');
  if (!auth) return fail('FORBIDDEN');
  const parsed = poSchema.safeParse(payload);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail(first.message === 'validation.noItems' ? 'PO_NO_ITEMS' : 'VALIDATION', { [first.path.join('.')]: first.message });
  }
  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc('save_purchase_order', {
    p_id: v.id ?? null, p_supplier: v.supplier_id, p_expected: v.expected_delivery_date || null, p_notes: v.notes ?? null, p_items: v.items,
  });
  if (error) return fail(mapDbError(error));
  revalidatePath('/', 'layout');
  return { ok: true, data: { id: data as string } };
}

async function simple(fn: 'send_purchase_order' | 'cancel_purchase_order', id: string): Promise<ActionResult> {
  const auth = await authorize('po.manage');
  if (!auth) return fail('FORBIDDEN');
  if (!zUuid.safeParse(id).success) return fail('VALIDATION');
  const { error } = await auth.supabase.rpc(fn, { p_id: id });
  if (error) return fail(mapDbError(error));
  revalidatePath('/', 'layout');
  return { ok: true };
}
export async function sendPurchaseOrder(id: string) { return simple('send_purchase_order', id); }
export async function cancelPurchaseOrder(id: string) { return simple('cancel_purchase_order', id); }

const receiveSchema = z.object({
  po_id: zUuid,
  location_id: zUuid,
  notes: zOptionalText(1000),
  idempotency_key: zUuid,
  items: z.array(z.object({ item_id: zUuid, quantity: z.coerce.number().int().min(0) })).min(1),
});

export async function receivePurchaseOrder(payload: z.input<typeof receiveSchema>): Promise<ActionResult> {
  const auth = await authorize('po.manage');
  if (!auth) return fail('FORBIDDEN');
  const parsed = receiveSchema.safeParse(payload);
  if (!parsed.success) return fail('VALIDATION', { location_id: 'validation.required' });
  const v = parsed.data;
  const lines = v.items.filter((i) => i.quantity > 0);
  if (!lines.length) return fail('INVALID_QUANTITY');
  const { error } = await auth.supabase.rpc('receive_purchase_order_items', {
    p_po: v.po_id, p_location: v.location_id, p_items: lines, p_notes: v.notes ?? null, p_idempotency_key: v.idempotency_key,
  });
  if (error) return fail(mapDbError(error));
  revalidatePath('/', 'layout');
  return { ok: true };
}
