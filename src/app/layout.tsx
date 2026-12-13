import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import { I18nProvider } from '@/i18n/client';
import { dictionaries } from '@/i18n/dictionaries';
import { getLocale } from '@/i18n/server';
import './globals.css';

export const metadata: Metadata = { title: 'Ada Campus Stores', description: 'Campus Inventory Management System' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body>
        <I18nProvider locale={locale} dictionary={dictionaries[locale]}>
          {children}
          <Toaster position="top-right" richColors closeButton />
        </I18nProvider>
      </body>
    </html>
  );
}
