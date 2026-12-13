import { z } from 'zod';
import { getCurrentProfile, type Profile } from '@/lib/auth';
import { can, type Permission } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';

export type ActionResult<T = unknown> =
  | { ok: true; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult<never> => ({ ok: false, error, fieldErrors });

/** Translate a Supabase / Postgres error into one of our language-neutral error codes. */
export function mapDbError(err: { message?: string; code?: string } | null | undefined): string {
  if (!err) return 'UNKNOWN';
  const msg = err.message ?? '';
  if (/^[A-Z][A-Z_]+$/.test(msg)) return msg;                    // our RAISE EXCEPTION codes
  if (err.code === '23505') {
    if (msg.includes('products_sku_uq')) return 'SKU_EXISTS';
    return 'DUPLICATE';
  }
  if (err.code === '23503') return 'IN_USE';
  if (err.code === '42501') return 'FORBIDDEN';
  if (err.code === '23514') return 'INVALID_VALUE';
  return 'UNKNOWN';
}

/** Zod error -> { field: messageKey } using the issue message as an i18n key. */
export function zodFields(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Server-side authorisation + DB client for a Server Action. */
export async function authorize(permission: Permission): Promise<{ profile: Profile; supabase: Awaited<ReturnType<typeof createSupabase>> } | null> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile.role, permission)) return null;
  return { profile, supabase: await createSupabase() };
}

// Reusable zod helpers (messages are i18n keys: validation.*)
export const zInt = (min = 1) =>
  z.coerce.number({ invalid_type_error: 'validation.quantity' }).int('validation.quantity').min(min, 'validation.quantity');
export const zText = (max = 500) => z.string().trim().max(max, 'validation.tooLong');
export const zRequired = (max = 200) => z.string().trim().min(1, 'validation.required').max(max, 'validation.tooLong');
export const zUuid = z.string().uuid('validation.required');
export const zOptionalText = (max = 1000) => z.string().trim().max(max, 'validation.tooLong').optional().transform((v) => v || null);
export const zEmailOpt = z.string().trim().email('validation.email').or(z.literal('')).optional().transform((v) => v || null);
