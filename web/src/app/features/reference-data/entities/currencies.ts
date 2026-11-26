import { Currency } from '../../../core/api/models';
import { activeStatus, defineEntity } from '../entity/entity-config';

const MAX_MINOR_UNIT = 4;

export const CURRENCIES = defineEntity<Currency>({
  title: 'Currencies',
  noun: 'currency',
  resource: '/api/currencies',
  paged: false,
  createBy: 'ADMIN',
  editBy: 'ADMIN',
  isActive: (currency) => currency.isActive !== false,
  columns: [
    { key: 'code', header: 'Code', value: (currency) => currency.code, role: 'title' },
    { key: 'name', header: 'Name', value: (currency) => currency.name, role: 'subtitle' },
    { key: 'numeric', header: 'Numeric code', value: (currency) => currency.numericCode },
    {
      key: 'symbol',
      header: 'Symbol',
      value: (currency) => currency.symbol ?? '—',
      role: 'trailing',
    },
    { key: 'minor', header: 'Decimals', value: (currency) => String(currency.minorUnit) },
    { key: 'status', header: 'Status', value: activeStatus, role: 'status' },
  ],
  fields: [
    {
      key: 'code',
      label: 'ISO code',
      type: 'text',
      required: true,
      minLength: 3,
      maxLength: 3,
      pattern: /^[A-Z]{3}$/,
      hint: 'three capital letters',
    },
    {
      key: 'numericCode',
      label: 'Numeric code',
      type: 'text',
      required: true,
      minLength: 3,
      maxLength: 3,
      pattern: /^[0-9]{3}$/,
      hint: 'three digits',
    },
    { key: 'name', label: 'Name', type: 'text', required: true, maxLength: 100 },
    { key: 'symbol', label: 'Symbol', type: 'text', maxLength: 10 },
    {
      key: 'minorUnit',
      label: 'Decimal places',
      type: 'number',
      required: true,
      min: 0,
      max: MAX_MINOR_UNIT,
      defaultValue: 2,
    },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true },
  ],
  toFormValue: (currency) => ({
    code: currency.code,
    numericCode: currency.numericCode,
    name: currency.name,
    symbol: currency.symbol,
    minorUnit: currency.minorUnit,
    isActive: currency.isActive !== false,
  }),
});
