import { Country } from '../../../core/api/models';
import { defineEntity } from '../entity/entity-config';
import { currencyOptions } from '../entity/lookup-options';
import { translate } from '../../../core/i18n/translate';

export const COUNTRIES = defineEntity<Country>({
  title: translate('referenceData.countries.title'),
  texts: 'referenceData.countries',
  resource: '/api/countries',
  paged: false,
  createBy: 'ADMIN',
  editBy: 'ADMIN',
  columns: [
    {
      key: 'name',
      header: translate('field.name'),
      value: (country) => country.name,
      role: 'title',
    },
    {
      key: 'iso',
      header: translate('fields.isoCode'),
      value: (country) => country.isoCode,
      role: 'subtitle',
    },
    {
      key: 'phone',
      header: translate('referenceData.countries.phoneCode'),
      value: (country) => country.phoneCode ?? '—',
    },
    {
      key: 'currency',
      header: translate('field.currency'),
      value: (country) => country.currency?.code ?? '—',
      role: 'trailing',
    },
  ],
  fields: [
    { key: 'name', label: translate('field.name'), type: 'text', required: true, maxLength: 100 },
    {
      key: 'isoCode',
      label: translate('fields.isoCode'),
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 3,
    },
    {
      key: 'phoneCode',
      label: translate('referenceData.countries.phoneCode'),
      type: 'text',
      maxLength: 10,
    },
    {
      key: 'currencyId',
      label: translate('field.currency'),
      type: 'select',
      options: currencyOptions,
    },
  ],
  toFormValue: (country) => ({
    name: country.name,
    isoCode: country.isoCode,
    phoneCode: country.phoneCode,
    currencyId: country.currency?.id,
  }),
});
