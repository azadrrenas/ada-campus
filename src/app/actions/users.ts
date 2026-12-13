'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { authorize, fail, mapDbError, zRequired, zUuid, zodFields, type ActionResult } from '@/lib/actions';
import { ROLES } from '@/lib/permissions';
import { createServiceClient, createSupabase } from '@/lib/supabase/server';

const role = z.enum(ROLES, { errorMap: () => ({ message: 'validation.required' }) });

const createSchema = z.object({
  name: zRequired(100),
  email: z.string().trim().email('validation.email'),
  password: z.string().min(8, 'validation.password'),
  role,
});

/** Admin only. Uses the service-role key on the server AFTER the admin check; the key never reaches the browser. */
export async function createUser(formData: FormData): Promise<ActionResult> {
  const auth = await authorize('users.manage');
  if (!auth) return fail('FORBIDDEN');
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail('VALIDATION', zodFields(parsed.error));
  const v = parsed.data;
  let admin;
  try { admin = createServiceClient(); } catch { return fail('SERVICE_KEY_MISSING'); }
  const { data, error } = await admin.auth.admin.createUser({ email: v.email, password: v.password, email_confirm: true, user_metadata: { name: v.name } });
  if (error || !data.user) return fail(/already|registered|exists/i.test(error?.message ?? '') ? 'EMAIL_EXISTS' : 'UNKNOWN', /already|registered|exists/i.test(error?.message ?? '') ? { email: 'error.EMAIL_EXISTS' } : undefined);
  const { error: pErr } = await admin.from('profiles').update({ role: v.role, name: v.name }).eq('id', data.user.id);
  if (pErr) return fail(mapDbError(pErr));
  revalidatePath('/users');
  return { ok: true };
}

const updateSchema = z.object({ id: zUuid, name: zRequired(100), role, status: z.enum(['active', 'inactive']) });

export async function updateUser(formData: FormData): Promise<ActionResult> {
  const auth = await authorize('users.manage');
  if (!auth) return fail('FORBIDDEN');
  const parsed = updateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail('VALIDATION', zodFields(parsed.error));
  const v = parsed.data;
  if (v.id === auth.profile.id && (v.role !== 'admin' || v.status !== 'active')) return fail('CANNOT_DEMOTE_SELF');
  const { data, error } = await auth.supabase.from('profiles').update({ name: v.name, role: v.role, status: v.status }).eq('id', v.id).select('id');
  if (error) return fail(mapDbError(error));
  if (!data?.length) return fail('FORBIDDEN');
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function changePassword(formData: FormData): Promise<ActionResult> {
  const auth = await authorize('settings.view');
  if (!auth) return fail('FORBIDDEN');
  const parsed = z.object({ password: z.string().min(8, 'validation.password'), confirm: z.string() })
    .refine((d) => d.password === d.confirm, { path: ['confirm'], message: 'validation.passwordMatch' }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail('VALIDATION', zodFields(parsed.error));
  const supabase = await createSupabase();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail('UNKNOWN');
  return { ok: true };
}
