import { Counterparty } from '../../../core/api/models';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { countryOptions, enumOptions } from '../entity/lookup-options';

export const COUNTERPARTY_TYPES: Readonly<Record<Counterparty['type'], string>> = {
  CUSTOMER: 'Customer',
  SUPPLIER: 'Supplier',
  BOTH: 'Customer and supplier',
};

export const COUNTERPARTIES = defineEntity<Counterparty>({
  title: 'Counterparties',
  noun: 'counterparty',
  resource: '/api/counterparties',
  paged: true,
  createBy: 'WRITER',
  editBy: 'WRITER',
  isActive: (counterparty) => counterparty.isActive !== false,
  columns: [
    { key: 'name', header: 'Name', value: (counterparty) => counterparty.name, role: 'title' },
    { key: 'code', header: 'Code', value: (counterparty) => counterparty.code },
    {
      key: 'type',
      header: 'Type',
      value: (counterparty) => COUNTERPARTY_TYPES[counterparty.type],
      role: 'subtitle',
    },
    {
      key: 'country',
      header: 'Country',
      value: (counterparty) => counterparty.country?.name ?? '—',
    },
    { key: 'tax', header: 'Tax number', value: (counterparty) => counterparty.taxNumber ?? '—' },
    { key: 'status', header: 'Status', value: activeStatus, role: 'status' },
  ],
  fields: [
    { key: 'name', label: 'Name', type: 'text', required: true, maxLength: 255, wide: true },
    { key: 'code', label: 'Code', type: 'text', required: true, maxLength: 50 },
    {
      key: 'type',
      label: 'Type',
      type: 'select',
      required: true,
      options: enumOptions(COUNTERPARTY_TYPES),
    },
    { key: 'taxNumber', label: 'Tax number', type: 'text', maxLength: 20 },
    { key: 'countryId', label: 'Country', type: 'select', options: countryOptions },
    { key: 'email', label: 'Email', type: 'email', maxLength: 255 },
    { key: 'phone', label: 'Phone', type: 'text', maxLength: 20 },
    { key: 'address', label: 'Address', type: 'text', maxLength: 500, wide: true },
    { key: 'notes', label: 'Notes', type: 'textarea', maxLength: 1000 },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true },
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
