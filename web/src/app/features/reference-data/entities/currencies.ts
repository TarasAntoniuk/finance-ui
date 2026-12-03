import { Currency } from '../../../core/api/models';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { translate } from '../../../core/i18n/translate';

const MAX_MINOR_UNIT = 4;

export const CURRENCIES = defineEntity<Currency>({
  title: translate('referenceData.currencies.title'),
  texts: 'referenceData.currencies',
  resource: '/api/currencies',
  paged: false,
  createBy: 'ADMIN',
  editBy: 'ADMIN',
  isActive: (currency) => currency.isActive !== false,
  columns: [
    {
      key: 'code',
      header: translate('fields.code'),
      value: (currency) => currency.code,
      role: 'title',
    },
    {
      key: 'name',
      header: translate('field.name'),
      value: (currency) => currency.name,
      role: 'subtitle',
    },
    {
      key: 'numeric',
      header: translate('referenceData.currencies.numericCode'),
      value: (currency) => currency.numericCode,
    },
    {
      key: 'symbol',
      header: translate('referenceData.currencies.symbol'),
      value: (currency) => currency.symbol ?? '—',
      role: 'trailing',
    },
    {
      key: 'minor',
      header: translate('referenceData.currencies.decimals'),
      value: (currency) => String(currency.minorUnit),
    },
    { key: 'status', header: translate('field.status'), value: activeStatus, role: 'status' },
  ],
  fields: [
    {
      key: 'code',
      label: translate('fields.isoCode'),
      type: 'text',
      required: true,
      minLength: 3,
      maxLength: 3,
      pattern: /^[A-Z]{3}$/,
      hint: translate('referenceData.currencies.codeHint'),
    },
    {
      key: 'numericCode',
      label: translate('referenceData.currencies.numericCode'),
      type: 'text',
      required: true,
      minLength: 3,
      maxLength: 3,
      pattern: /^[0-9]{3}$/,
      hint: translate('referenceData.currencies.numericHint'),
    },
    { key: 'name', label: translate('field.name'), type: 'text', required: true, maxLength: 100 },
    {
      key: 'symbol',
      label: translate('referenceData.currencies.symbol'),
      type: 'text',
      maxLength: 10,
    },
    {
      key: 'minorUnit',
      label: translate('referenceData.currencies.decimalPlaces'),
      type: 'number',
      required: true,
      min: 0,
      max: MAX_MINOR_UNIT,
      defaultValue: 2,
    },
    { key: 'isActive', label: translate('fields.active'), type: 'checkbox', defaultValue: true },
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
