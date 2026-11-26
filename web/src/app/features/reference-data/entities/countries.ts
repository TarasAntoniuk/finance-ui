import { Country } from '../../../core/api/models';
import { defineEntity } from '../entity/entity-config';
import { currencyOptions } from '../entity/lookup-options';

export const COUNTRIES = defineEntity<Country>({
  title: 'Countries',
  noun: 'country',
  resource: '/api/countries',
  paged: false,
  createBy: 'ADMIN',
  editBy: 'ADMIN',
  columns: [
    { key: 'name', header: 'Name', value: (country) => country.name, role: 'title' },
    { key: 'iso', header: 'ISO code', value: (country) => country.isoCode, role: 'subtitle' },
    { key: 'phone', header: 'Phone code', value: (country) => country.phoneCode ?? '—' },
    {
      key: 'currency',
      header: 'Currency',
      value: (country) => country.currency?.code ?? '—',
      role: 'trailing',
    },
  ],
  fields: [
    { key: 'name', label: 'Name', type: 'text', required: true, maxLength: 100 },
    { key: 'isoCode', label: 'ISO code', type: 'text', required: true, minLength: 2, maxLength: 3 },
    { key: 'phoneCode', label: 'Phone code', type: 'text', maxLength: 10 },
    { key: 'currencyId', label: 'Currency', type: 'select', options: currencyOptions },
  ],
  toFormValue: (country) => ({
    name: country.name,
    isoCode: country.isoCode,
    phoneCode: country.phoneCode,
    currencyId: country.currency?.id,
  }),
});
