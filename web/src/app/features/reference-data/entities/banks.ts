import { Bank } from '../../../core/api/models';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { counterpartyOptions, countryOptions } from '../entity/lookup-options';
import { translate } from '../../../core/i18n/translate';

export const BANKS = defineEntity<Bank>({
  title: translate('referenceData.banks.title'),
  texts: 'referenceData.banks',
  resource: '/api/banks',
  paged: false,
  createBy: 'ADMIN',
  editBy: 'ADMIN',
  isActive: (bank) => bank.isActive !== false,
  columns: [
    { key: 'name', header: translate('field.name'), value: (bank) => bank.name, role: 'title' },
    {
      key: 'swift',
      header: translate('fields.swift'),
      value: (bank) => bank.swiftCode,
      role: 'subtitle',
    },
    {
      key: 'country',
      header: translate('fields.country'),
      value: (bank) => bank.country?.name ?? '—',
      role: 'trailing',
    },
    { key: 'phone', header: translate('fields.phone'), value: (bank) => bank.phoneNumber ?? '—' },
    { key: 'status', header: translate('field.status'), value: activeStatus, role: 'status' },
  ],
  fields: [
    {
      key: 'name',
      label: translate('field.name'),
      type: 'text',
      required: true,
      maxLength: 100,
      wide: true,
    },
    {
      key: 'swiftCode',
      label: translate('referenceData.banks.swiftCode'),
      type: 'text',
      required: true,
      maxLength: 20,
    },
    {
      key: 'countryId',
      label: translate('fields.country'),
      type: 'select',
      required: true,
      options: countryOptions,
    },
    { key: 'phoneNumber', label: translate('fields.phone'), type: 'text', maxLength: 20 },
    {
      key: 'website',
      label: translate('referenceData.banks.website'),
      type: 'text',
      maxLength: 100,
    },
    {
      key: 'address',
      label: translate('fields.address'),
      type: 'text',
      maxLength: 200,
      wide: true,
    },
    {
      key: 'counterpartyId',
      label: translate('referenceData.banks.linkedCounterparty'),
      type: 'select',
      options: counterpartyOptions,
      wide: true,
    },
    { key: 'isActive', label: translate('fields.active'), type: 'checkbox', defaultValue: true },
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
