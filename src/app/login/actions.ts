'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSupabase } from '@/lib/supabase/server';
import { fail, type ActionResult, zodFields } from '@/lib/actions';

const schema = z.object({
  email: z.string().trim().email('validation.email'),
  password: z.string().min(1, 'validation.required'),
});

export async function login(formData: FormData): Promise<ActionResult> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail('VALIDATION', zodFields(parsed.error));
  const supabase = await createSupabase();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return fail('INVALID_CREDENTIALS');

  // Deactivated accounts may not sign in.
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('profiles').select('status').eq('id', user!.id).maybeSingle();
  if (!profile || profile.status !== 'active') {
    await supabase.auth.signOut();
    return fail('ACCOUNT_INACTIVE');
  }
  return { ok: true };
}

export async function logout() {
  const supabase = await createSupabase();
  await supabase.auth.signOut();
  redirect('/login');
}
