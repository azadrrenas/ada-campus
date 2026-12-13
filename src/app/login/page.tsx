import { Warehouse } from 'lucide-react';
import { LoginForm } from './LoginForm';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { getT } from '@/i18n/server';

export default async function LoginPage() {
  const { t } = await getT();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-brand-900 px-4">
      <div className="absolute right-4 top-4"><LanguageSwitcher /></div>
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center text-white">
          <Warehouse className="mb-3 h-10 w-10 text-brand-300" />
          <h1 className="text-2xl font-semibold">Ada Campus Stores</h1>
          <p className="mt-1 text-sm text-slate-300">{t('app.tagline')}</p>
        </div>
        <div className="card p-6">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">{t('auth.signIn')}</h2>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
