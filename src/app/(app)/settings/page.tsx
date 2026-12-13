import { Card, DefList, PageHeader } from '@/components/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { FormDialog } from '@/components/FormDialog';
import { requirePermission } from '@/lib/auth';
import { getT } from '@/i18n/server';
import { changePassword } from '@/app/actions/users';

export default async function SettingsPage() {
  const profile = await requirePermission('settings.view');
  const { t } = await getT();
  return (
    <>
      <PageHeader title={t('nav.settings')} subtitle={t('settings.subtitle')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t('settings.profile')}>
          <DefList items={[{ label: t('common.name'), value: profile.name }, { label: t('common.email'), value: profile.email }, { label: t('users.role'), value: t(`role.${profile.role}`) }]} />
        </Card>
        <Card title={t('common.language')}>
          <p className="mb-3 text-sm text-slate-500">{t('settings.languageHint')}</p>
          <LanguageSwitcher />
        </Card>
        <Card title={t('settings.security')}>
          <FormDialog title={t('settings.changePassword')} triggerLabel={t('settings.changePassword')} icon="edit" variant="secondary" action={changePassword}
            fields={[{ name: 'password', type: 'password', label: t('settings.newPassword'), required: true, hint: t('users.passwordHint') }, { name: 'confirm', type: 'password', label: t('settings.confirmPassword'), required: true }]} />
        </Card>
      </div>
    </>
  );
}
