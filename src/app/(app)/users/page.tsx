import { FormDialog, type FieldDef } from '@/components/FormDialog';
import { PageHeader, StatusBadge, Table, TBody, THead } from '@/components/ui';
import { requirePermission } from '@/lib/auth';
import { ROLES } from '@/lib/permissions';
import { createSupabase } from '@/lib/supabase/server';
import { getT } from '@/i18n/server';
import { fmtDate } from '@/lib/format';
import { createUser, updateUser } from '@/app/actions/users';

export default async function UsersPage() {
  const me = await requirePermission('users.manage');
  const { t, locale } = await getT();
  const supabase = await createSupabase();
  const { data: users } = await supabase.from('profiles').select('*').order('name');
  const roleOpts = ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }));
  const createFields: FieldDef[] = [
    { name: 'name', label: t('common.name'), required: true },
    { name: 'email', label: t('common.email'), type: 'email', required: true },
    { name: 'password', type: 'password', label: t('auth.password'), required: true, hint: t('users.passwordHint') },
    { name: 'role', label: t('users.role'), type: 'select', required: true, options: roleOpts },
  ];
  const editFields: FieldDef[] = [
    { name: 'name', label: t('common.name'), required: true },
    { name: 'role', label: t('users.role'), type: 'select', required: true, options: roleOpts },
    { name: 'status', label: t('common.status'), type: 'select', required: true, options: [{ value: 'active', label: t('status.active') }, { value: 'inactive', label: t('status.inactive') }] },
  ];
  return (
    <>
      <PageHeader title={t('nav.users')} subtitle={t('users.subtitle')} actions={<FormDialog title={t('users.add')} triggerLabel={t('users.add')} fields={createFields} action={createUser} />} />
      <Table>
        <THead><tr><th className="th">{t('common.name')}</th><th className="th">{t('common.email')}</th><th className="th">{t('users.role')}</th><th className="th">{t('common.status')}</th><th className="th">{t('common.created')}</th><th className="th" /></tr></THead>
        <TBody>{(users ?? []).map((u) => (
          <tr key={u.id} className="hover:bg-slate-50">
            <td className="td font-medium text-slate-900">{u.name}{u.id === me.id && <span className="ml-2 text-xs text-slate-400">({t('users.you')})</span>}</td>
            <td className="td">{u.email}</td><td className="td">{t(`role.${u.role}`)}</td><td className="td"><StatusBadge code={u.status} t={t} /></td><td className="td">{fmtDate(locale, u.created_at)}</td>
            <td className="td text-right"><FormDialog title={t('users.edit')} triggerLabel={t('common.edit')} icon="edit" variant="ghost" fields={editFields} action={updateUser} initial={{ id: u.id, name: u.name, role: u.role, status: u.status }} /></td>
          </tr>))}</TBody>
      </Table>
    </>
  );
}
