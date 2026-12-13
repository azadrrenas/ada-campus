'use client';
import { useT } from '@/i18n/client';
import { ErrorState } from '@/components/ui';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  const t = useT();
  return (
    <div className="mx-auto max-w-xl space-y-4 py-10">
      <ErrorState message={t('error.page')} />
      <button className="btn-primary" onClick={reset}>{t('common.retry')}</button>
    </div>
  );
}
