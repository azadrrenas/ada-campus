import type { FieldDef } from '@/components/FormDialog';
import type { TFunction } from '@/i18n/dictionaries';

type Opt = { id: string; name: string };
// The product form has no quantity/stock field on purpose: stock comes from the ledger only.
export function productFields(t: TFunction, categories: Opt[], suppliers: Opt[]): FieldDef[] {
  return [
    { name: 'sku', label: t('product.sku'), required: true, placeholder: 'STA-001' },
    { name: 'name', label: t('common.name'), required: true },
    { name: 'category_id', label: t('category.category'), type: 'select', required: true, options: categories.map((c) => ({ value: c.id, label: c.name })) },
    { name: 'supplier_id', label: t('supplier.supplier'), type: 'select', options: suppliers.map((c) => ({ value: c.id, label: c.name })) },
    { name: 'unit', label: t('product.unit'), required: true, placeholder: 'pcs, box, ream…' },
    { name: 'minimum_stock', label: t('product.minimumStock'), type: 'number', min: '0', step: '1', required: true },
    { name: 'unit_cost', label: t('product.unitCost'), type: 'number', min: '0', step: '0.01', hint: t('product.unitCostHint') },
    { name: 'status', label: t('common.status'), type: 'select', required: true, options: [{ value: 'active', label: t('status.active') }, { value: 'inactive', label: t('status.inactive') }] },
    { name: 'description', label: t('common.description'), type: 'textarea' },
  ];
}
