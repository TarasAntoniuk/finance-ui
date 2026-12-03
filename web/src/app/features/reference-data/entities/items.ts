import { Item } from '../../../core/api/models';
import {
  ITEM_TYPE_LABELS,
  VAT_CATEGORY_LABELS,
  formatUnit,
  formatVat,
} from '../../../shared/format/item-codes';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { enumOptions } from '../entity/lookup-options';
import { translate } from '../../../core/i18n/translate';

const MAX_VAT_RATE = 100;
const UNIT_CODE_PATTERN = /^[A-Z0-9]{2,3}$/;

const vatCategoryOptions = Object.fromEntries(
  Object.entries(VAT_CATEGORY_LABELS).map(([code, label]) => [code, `${code} · ${label}`]),
);

export const ITEMS = defineEntity<Item>({
  title: translate('referenceData.items.title'),
  texts: 'referenceData.items',
  resource: '/api/items',
  paged: true,
  createBy: 'WRITER',
  editBy: 'WRITER',
  isActive: (item) => item.isActive !== false,
  listFilters: { searchLabel: translate('referenceData.items.search'), activeOnly: true },
  columns: [
    {
      key: 'name',
      header: translate('field.name'),
      value: (item) => item.name ?? '—',
      role: 'title',
    },
    {
      key: 'code',
      header: translate('fields.code'),
      value: (item) => item.code ?? '—',
      role: 'subtitle',
    },
    {
      key: 'type',
      header: translate('field.type'),
      value: (item) => (item.type ? ITEM_TYPE_LABELS[item.type] : '—'),
    },
    {
      key: 'unit',
      header: translate('fields.unit'),
      value: (item) => formatUnit(item.unitCode),
      role: 'trailing',
    },
    {
      key: 'vat',
      header: translate('fields.vat'),
      value: (item) => formatVat(item.vatCategory, item.vatRate),
      nowrap: true,
    },
    { key: 'status', header: translate('field.status'), value: activeStatus, role: 'status' },
  ],
  fields: [
    { key: 'code', label: translate('fields.code'), type: 'text', required: true, maxLength: 50 },
    {
      key: 'type',
      label: translate('field.type'),
      type: 'select',
      required: true,
      defaultValue: 'SERVICE',
      options: enumOptions(ITEM_TYPE_LABELS),
    },
    {
      key: 'name',
      label: translate('field.name'),
      type: 'text',
      required: true,
      maxLength: 255,
      wide: true,
    },
    {
      key: 'unitCode',
      label: translate('referenceData.items.unitCode'),
      type: 'text',
      required: true,
      pattern: UNIT_CODE_PATTERN,
      hint: translate('referenceData.items.unitHint'),
    },
    {
      key: 'vatCategory',
      label: translate('referenceData.items.vatCategory'),
      type: 'select',
      required: true,
      defaultValue: 'S',
      options: enumOptions(vatCategoryOptions),
    },
    {
      key: 'vatRate',
      label: translate('referenceData.items.vatRate'),
      type: 'number',
      required: true,
      min: 0,
      max: MAX_VAT_RATE,
      hint: translate('referenceData.items.vatRateHint'),
    },
    {
      key: 'description',
      label: translate('field.description'),
      type: 'textarea',
      maxLength: 1000,
    },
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
