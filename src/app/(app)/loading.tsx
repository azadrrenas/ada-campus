import { getT } from '@/i18n/server';

export default async function Loading() {
  const { t } = await getT();
  return (
    <div className="flex items-center gap-3 py-16 text-sm text-slate-500" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
      {t('common.loading')}
    </div>
  );
}
