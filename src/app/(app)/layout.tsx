import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { getCurrentProfile } from '@/lib/auth';
import { logout } from '@/app/login/actions';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  return <AppShell role={profile.role} userName={profile.name} logout={logout}>{children}</AppShell>;
}
