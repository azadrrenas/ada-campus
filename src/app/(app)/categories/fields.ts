import type { FieldDef } from '@/components/FormDialog';
import type { TFunction } from '@/i18n/dictionaries';

export const categoryFields = (t: TFunction): FieldDef[] => [
  { name: 'name', label: t('common.name'), required: true, colSpan: 2 },
  { name: 'description', label: t('common.description'), type: 'textarea' },
];
