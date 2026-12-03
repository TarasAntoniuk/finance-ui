import { Counterparty } from '../../../core/api/models';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { countryOptions, enumOptions } from '../entity/lookup-options';
import { translate } from '../../../core/i18n/translate';

export const COUNTERPARTY_TYPES: Readonly<Record<Counterparty['type'], string>> = {
  CUSTOMER: translate('referenceData.counterparties.types.CUSTOMER'),
  SUPPLIER: translate('referenceData.counterparties.types.SUPPLIER'),
  BOTH: translate('referenceData.counterparties.types.BOTH'),
};

export const COUNTERPARTIES = defineEntity<Counterparty>({
  title: translate('referenceData.counterparties.title'),
  texts: 'referenceData.counterparties',
  resource: '/api/counterparties',
  paged: true,
  createBy: 'WRITER',
  editBy: 'WRITER',
  isActive: (counterparty) => counterparty.isActive !== false,
  columns: [
    {
      key: 'name',
      header: translate('field.name'),
      value: (counterparty) => counterparty.name,
      role: 'title',
    },
    { key: 'code', header: translate('fields.code'), value: (counterparty) => counterparty.code },
    {
      key: 'type',
      header: translate('field.type'),
      value: (counterparty) => COUNTERPARTY_TYPES[counterparty.type],
      role: 'subtitle',
    },
    {
      key: 'country',
      header: translate('fields.country'),
      value: (counterparty) => counterparty.country?.name ?? '—',
    },
    {
      key: 'tax',
      header: translate('fields.taxNumber'),
      value: (counterparty) => counterparty.taxNumber ?? '—',
    },
    { key: 'status', header: translate('field.status'), value: activeStatus, role: 'status' },
  ],
  fields: [
    {
      key: 'name',
      label: translate('field.name'),
      type: 'text',
      required: true,
      maxLength: 255,
      wide: true,
    },
    { key: 'code', label: translate('fields.code'), type: 'text', required: true, maxLength: 50 },
    {
      key: 'type',
      label: translate('field.type'),
      type: 'select',
      required: true,
      options: enumOptions(COUNTERPARTY_TYPES),
    },
    { key: 'taxNumber', label: translate('fields.taxNumber'), type: 'text', maxLength: 20 },
    {
      key: 'countryId',
      label: translate('fields.country'),
      type: 'select',
      options: countryOptions,
    },
    { key: 'email', label: translate('fields.email'), type: 'email', maxLength: 255 },
    { key: 'phone', label: translate('fields.phone'), type: 'text', maxLength: 20 },
    {
      key: 'address',
      label: translate('fields.address'),
      type: 'text',
      maxLength: 500,
      wide: true,
    },
    { key: 'notes', label: translate('fields.notes'), type: 'textarea', maxLength: 1000 },
    { key: 'isActive', label: translate('fields.active'), type: 'checkbox', defaultValue: true },
  ],
  toFormValue: (counterparty) => ({
    name: counterparty.name,
    code: counterparty.code,
    type: counterparty.type,
    taxNumber: counterparty.taxNumber,
    countryId: counterparty.country?.id,
    email: counterparty.email,
    phone: counterparty.phone,
    address: counterparty.address,
    notes: counterparty.notes,
    isActive: counterparty.isActive !== false,
  }),
});
