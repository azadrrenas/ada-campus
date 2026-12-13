import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createSupabase } from '@/lib/supabase/server';
import { can, type Permission, type Role } from '@/lib/permissions';

export type Profile = { id: string; name: string; email: string; role: Role; status: 'active' | 'inactive' };

/** Validated session user + profile (uses auth.getUser(), which verifies the JWT with Supabase Auth). */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('profiles').select('id,name,email,role,status').eq('id', user.id).maybeSingle();
  if (!data || data.status !== 'active') return null;
  return data as Profile;
});

/** For pages: redirect to login, or to the dashboard when the role lacks the permission. */
export async function requirePermission(permission: Permission): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  if (!can(profile.role, permission)) redirect('/dashboard?denied=1');
  return profile;
}
