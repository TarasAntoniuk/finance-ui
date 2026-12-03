import { Schemas } from '../../../core/api/models';
import { formatDate } from '../../../shared/format/date-time';
import { formatRate } from '../../../shared/format/money';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { currencyOptions } from '../entity/lookup-options';
import { translate } from '../../../core/i18n/translate';

type ExchangeRate = Schemas['ExternalExchangeRateResponseDto'] & { readonly id: number };

const MIN_RATE = 0.000001;

export const EXCHANGE_RATES = defineEntity<ExchangeRate>({
  title: translate('referenceData.exchangeRates.title'),
  texts: 'referenceData.exchangeRates',
  resource: '/api/exchange-rates',
  paged: true,
  createBy: 'ADMIN',
  editBy: 'ADMIN',
  isActive: (rate) => rate.isActive !== false,
  dateFilter: {
    label: translate('referenceData.exchangeRates.latestOn'),
    path: (date) => `/api/exchange-rates/latest/${date}`,
  },
  columns: [
    {
      key: 'pair',
      header: translate('referenceData.exchangeRates.pair'),
      value: (rate) => `${rate.currencyFrom?.code ?? '?'} → ${rate.currencyTo?.code ?? '?'}`,
      role: 'title',
      nowrap: true,
    },
    {
      key: 'date',
      header: translate('field.date'),
      value: (rate) => formatDate(rate.exchangeDate),
      role: 'subtitle',
    },
    {
      key: 'rate',
      header: translate('fields.rate'),
      value: (rate) => formatRate(rate.rate),
      align: 'end',
      role: 'trailing',
    },
    { key: 'source', header: translate('fields.source'), value: (rate) => rate.source },
    { key: 'status', header: translate('field.status'), value: activeStatus, role: 'status' },
  ],
  fields: [
    { key: 'exchangeDate', label: translate('field.date'), type: 'date', required: true },
    { key: 'rate', label: translate('fields.rate'), type: 'number', required: true, min: MIN_RATE },
    {
      key: 'currencyFromId',
      label: translate('referenceData.exchangeRates.from'),
      type: 'select',
      required: true,
      options: currencyOptions,
    },
    {
      key: 'currencyToId',
      label: translate('referenceData.exchangeRates.to'),
      type: 'select',
      required: true,
      options: currencyOptions,
    },
    {
      key: 'source',
      label: translate('fields.source'),
      type: 'text',
      required: true,
      maxLength: 100,
      defaultValue: 'MANUAL',
    },
    {
      key: 'sourceUrl',
      label: translate('referenceData.exchangeRates.sourceUrl'),
      type: 'text',
      maxLength: 500,
      wide: true,
    },
    { key: 'isActive', label: translate('fields.active'), type: 'checkbox', defaultValue: true },
  ],
  toFormValue: (rate) => ({
    exchangeDate: rate.exchangeDate,
    rate: rate.rate,
    currencyFromId: rate.currencyFrom?.id,
    currencyToId: rate.currencyTo?.id,
    source: rate.source,
    sourceUrl: rate.sourceUrl,
    isActive: rate.isActive !== false,
  }),
});
