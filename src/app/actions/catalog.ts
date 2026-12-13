'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { authorize, fail, mapDbError, zEmailOpt, zOptionalText, zRequired, zodFields, zUuid, type ActionResult } from '@/lib/actions';

const emptyToUndef = (v: unknown) => (v === '' || v === null ? undefined : v);
const optionalUuid = z.preprocess(emptyToUndef, zUuid.optional()).transform((v) => v ?? null);
const optionalCost = z.preprocess(emptyToUndef, z.coerce.number({ invalid_type_error: 'validation.number' }).min(0, 'validation.number').max(99999999, 'validation.number').optional()).transform((v) => v ?? null);
const status = z.enum(['active', 'inactive'], { errorMap: () => ({ message: 'validation.required' }) });

// NOTE: there is deliberately no stock/quantity field anywhere in the product schema.
const productSchema = z.object({
  id: optionalUuid,
  sku: zRequired(64),
  name: zRequired(200),
  description: zOptionalText(2000),
  category_id: zUuid,
  supplier_id: optionalUuid,
  unit: zRequired(30),
  minimum_stock: z.coerce.number({ invalid_type_error: 'validation.quantity' }).int('validation.quantity').min(0, 'validation.quantity'),
  unit_cost: optionalCost,
  status,
});

export async function saveProduct(formData: FormData): Promise<ActionResult> {
  const auth = await authorize('catalog.manage');
  if (!auth) return fail('FORBIDDEN');
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail('VALIDATION', zodFields(parsed.error));
  const { id, ...row } = parsed.data;
  row.sku = row.sku.trim();
  const q = id ? auth.supabase.from('products').update(row).eq('id', id) : auth.supabase.from('products').insert(row);
  const { error } = await q;
  if (error) {
    const code = mapDbError(error);
    return fail(code, code === 'SKU_EXISTS' ? { sku: 'error.SKU_EXISTS' } : undefined);
  }
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function setProductStatus(id: string, next: 'active' | 'inactive'): Promise<ActionResult> {
  const auth = await authorize('catalog.manage');
  if (!auth) return fail('FORBIDDEN');
  if (!zUuid.safeParse(id).success || !status.safeParse(next).success) return fail('VALIDATION');
  const { data, error } = await auth.supabase.from('products').update({ status: next }).eq('id', id).select('id');
  if (error) return fail(mapDbError(error));
  if (!data?.length) return fail('FORBIDDEN');
  revalidatePath('/', 'layout');
  return { ok: true };
}

const categorySchema = z.object({ id: optionalUuid, name: zRequired(100), description: zOptionalText(1000) });

export async function saveCategory(formData: FormData): Promise<ActionResult> {
  const auth = await authorize('catalog.manage');
  if (!auth) return fail('FORBIDDEN');
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail('VALIDATION', zodFields(parsed.error));
  const { id, ...row } = parsed.data;
  const { error } = id ? await auth.supabase.from('categories').update(row).eq('id', id) : await auth.supabase.from('categories').insert(row);
  if (error) {
    const code = mapDbError(error);
    return fail(code === 'DUPLICATE' ? 'NAME_EXISTS' : code, code === 'DUPLICATE' ? { name: 'error.NAME_EXISTS' } : undefined);
  }
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** Safe deletion: the FK is ON DELETE RESTRICT, so a category that still has products cannot be removed. */
export async function deleteCategory(id: string): Promise<ActionResult> {
  const auth = await authorize('catalog.manage');
  if (!auth) return fail('FORBIDDEN');
  if (!zUuid.safeParse(id).success) return fail('VALIDATION');
  const { count } = await auth.supabase.from('products').select('id', { count: 'exact', head: true }).eq('category_id', id);
  if (count) return fail('CATEGORY_IN_USE');
  const { error } = await auth.supabase.from('categories').delete().eq('id', id);
  if (error) return fail(mapDbError(error) === 'IN_USE' ? 'CATEGORY_IN_USE' : mapDbError(error));
  revalidatePath('/', 'layout');
  return { ok: true };
}

const supplierSchema = z.object({
  id: optionalUuid,
  name: zRequired(200),
  contact_person: zOptionalText(200),
  email: zEmailOpt,
  phone: zOptionalText(50),
  address: zOptionalText(500),
  notes: zOptionalText(2000),
  status,
});

export async function saveSupplier(formData: FormData): Promise<ActionResult> {
  const auth = await authorize('catalog.manage');
  if (!auth) return fail('FORBIDDEN');
  const parsed = supplierSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail('VALIDATION', zodFields(parsed.error));
  const { id, ...row } = parsed.data;
  const { error } = id ? await auth.supabase.from('suppliers').update(row).eq('id', id) : await auth.supabase.from('suppliers').insert(row);
  if (error) {
    const code = mapDbError(error);
    return fail(code === 'DUPLICATE' ? 'NAME_EXISTS' : code, code === 'DUPLICATE' ? { name: 'error.NAME_EXISTS' } : undefined);
  }
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function setSupplierStatus(id: string, next: 'active' | 'inactive'): Promise<ActionResult> {
  const auth = await authorize('catalog.manage');
  if (!auth) return fail('FORBIDDEN');
  if (!zUuid.safeParse(id).success || !status.safeParse(next).success) return fail('VALIDATION');
  const { data, error } = await auth.supabase.from('suppliers').update({ status: next }).eq('id', id).select('id');
  if (error) return fail(mapDbError(error));
  if (!data?.length) return fail('FORBIDDEN');
  revalidatePath('/', 'layout');
  return { ok: true };
}

const locationSchema = z.object({ id: optionalUuid, name: zRequired(100), description: zOptionalText(1000), status });

export async function saveLocation(formData: FormData): Promise<ActionResult> {
  const auth = await authorize('locations.manage');
  if (!auth) return fail('FORBIDDEN');
  const parsed = locationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail('VALIDATION', zodFields(parsed.error));
  const { id, ...row } = parsed.data;
  const { error } = id ? await auth.supabase.from('locations').update(row).eq('id', id) : await auth.supabase.from('locations').insert(row);
  if (error) {
    const code = mapDbError(error);
    return fail(code === 'DUPLICATE' ? 'NAME_EXISTS' : code, code === 'DUPLICATE' ? { name: 'error.NAME_EXISTS' } : undefined);
  }
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function setLocationStatus(id: string, next: 'active' | 'inactive'): Promise<ActionResult> {
  const auth = await authorize('locations.manage');
  if (!auth) return fail('FORBIDDEN');
  if (!zUuid.safeParse(id).success || !status.safeParse(next).success) return fail('VALIDATION');
  const { data, error } = await auth.supabase.from('locations').update({ status: next }).eq('id', id).select('id');
  if (error) return fail(mapDbError(error));
  if (!data?.length) return fail('FORBIDDEN');
  revalidatePath('/', 'layout');
  return { ok: true };
}
