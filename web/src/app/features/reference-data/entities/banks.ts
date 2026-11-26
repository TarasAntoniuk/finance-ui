import { Bank } from '../../../core/api/models';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { counterpartyOptions, countryOptions } from '../entity/lookup-options';

export const BANKS = defineEntity<Bank>({
  title: 'Banks',
  noun: 'bank',
  resource: '/api/banks',
  paged: false,
  createBy: 'ADMIN',
  editBy: 'ADMIN',
  isActive: (bank) => bank.isActive !== false,
  columns: [
    { key: 'name', header: 'Name', value: (bank) => bank.name, role: 'title' },
    { key: 'swift', header: 'SWIFT', value: (bank) => bank.swiftCode, role: 'subtitle' },
    {
      key: 'country',
      header: 'Country',
      value: (bank) => bank.country?.name ?? '—',
      role: 'trailing',
    },
    { key: 'phone', header: 'Phone', value: (bank) => bank.phoneNumber ?? '—' },
    { key: 'status', header: 'Status', value: activeStatus, role: 'status' },
  ],
  fields: [
    { key: 'name', label: 'Name', type: 'text', required: true, maxLength: 100, wide: true },
    { key: 'swiftCode', label: 'SWIFT code', type: 'text', required: true, maxLength: 20 },
    { key: 'countryId', label: 'Country', type: 'select', required: true, options: countryOptions },
    { key: 'phoneNumber', label: 'Phone', type: 'text', maxLength: 20 },
    { key: 'website', label: 'Website', type: 'text', maxLength: 100 },
    { key: 'address', label: 'Address', type: 'text', maxLength: 200, wide: true },
    {
      key: 'counterpartyId',
      label: 'Linked counterparty',
      type: 'select',
      options: counterpartyOptions,
      wide: true,
    },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true },
  ],
  toFormValue: (bank) => ({
    name: bank.name,
    swiftCode: bank.swiftCode,
    countryId: bank.country?.id,
    phoneNumber: bank.phoneNumber,
    website: bank.website,
    address: bank.address,
    counterpartyId: bank.counterparty?.id,
    isActive: bank.isActive !== false,
  }),
});
