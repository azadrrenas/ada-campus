import type { FieldDef } from '@/components/FormDialog';
import type { TFunction } from '@/i18n/dictionaries';

export const supplierFields = (t: TFunction): FieldDef[] => [
  { name: 'name', label: t('common.name'), required: true, colSpan: 2 },
  { name: 'contact_person', label: t('supplier.contactPerson') },
  { name: 'email', label: t('common.email'), type: 'email' },
  { name: 'phone', label: t('supplier.phone') },
  { name: 'status', label: t('common.status'), type: 'select', required: true, options: [{ value: 'active', label: t('status.active') }, { value: 'inactive', label: t('status.inactive') }] },
  { name: 'address', label: t('supplier.address'), type: 'textarea' },
  { name: 'notes', label: t('common.notes'), type: 'textarea' },
];
