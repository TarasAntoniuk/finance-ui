import { Item } from '../../../core/api/models';
import {
  ITEM_TYPE_LABELS,
  VAT_CATEGORY_LABELS,
  formatUnit,
  formatVat,
} from '../../../shared/format/item-codes';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { enumOptions } from '../entity/lookup-options';

const MAX_VAT_RATE = 100;
const UNIT_CODE_PATTERN = /^[A-Z0-9]{2,3}$/;

const vatCategoryOptions = Object.fromEntries(
  Object.entries(VAT_CATEGORY_LABELS).map(([code, label]) => [code, `${code} · ${label}`]),
);

export const ITEMS = defineEntity<Item>({
  title: 'Items',
  noun: 'item',
  resource: '/api/items',
  paged: true,
  createBy: 'WRITER',
  editBy: 'WRITER',
  isActive: (item) => item.isActive !== false,
  listFilters: { searchLabel: 'Search code or name', activeOnly: true },
  columns: [
    { key: 'name', header: 'Name', value: (item) => item.name ?? '—', role: 'title' },
    { key: 'code', header: 'Code', value: (item) => item.code ?? '—', role: 'subtitle' },
    {
      key: 'type',
      header: 'Type',
      value: (item) => (item.type ? ITEM_TYPE_LABELS[item.type] : '—'),
    },
    { key: 'unit', header: 'Unit', value: (item) => formatUnit(item.unitCode), role: 'trailing' },
    {
      key: 'vat',
      header: 'VAT',
      value: (item) => formatVat(item.vatCategory, item.vatRate),
      nowrap: true,
    },
    { key: 'status', header: 'Status', value: activeStatus, role: 'status' },
  ],
  fields: [
    { key: 'code', label: 'Code', type: 'text', required: true, maxLength: 50 },
    {
      key: 'type',
      label: 'Type',
      type: 'select',
      required: true,
      defaultValue: 'SERVICE',
      options: enumOptions(ITEM_TYPE_LABELS),
    },
    { key: 'name', label: 'Name', type: 'text', required: true, maxLength: 255, wide: true },
    {
      key: 'unitCode',
      label: 'Unit code',
      type: 'text',
      required: true,
      pattern: UNIT_CODE_PATTERN,
      hint: 'UN/ECE Rec 20 code in capitals, e.g. HUR, DAY, C62',
    },
    {
      key: 'vatCategory',
      label: 'VAT category',
      type: 'select',
      required: true,
      defaultValue: 'S',
      options: enumOptions(vatCategoryOptions),
    },
    {
      key: 'vatRate',
      label: 'VAT rate, %',
      type: 'number',
      required: true,
      min: 0,
      max: MAX_VAT_RATE,
      hint: 'Positive for S, 0 for every other category',
    },
    { key: 'description', label: 'Description', type: 'textarea', maxLength: 1000 },
  ],
  toFormValue: (item) => ({
    code: item.code,
    type: item.type,
    name: item.name,
    unitCode: item.unitCode,
    vatCategory: item.vatCategory,
    vatRate: item.vatRate,
    description: item.description,
  }),
});
