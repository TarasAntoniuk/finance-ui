import { Schemas } from '../../../core/api/models';
import { formatDate } from '../../../shared/format/date-time';
import { formatRate } from '../../../shared/format/money';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { currencyOptions } from '../entity/lookup-options';

type ExchangeRate = Schemas['ExternalExchangeRateResponseDto'] & { readonly id: number };

const MIN_RATE = 0.000001;

export const EXCHANGE_RATES = defineEntity<ExchangeRate>({
  title: 'Exchange rates',
  noun: 'exchange rate',
  resource: '/api/exchange-rates',
  paged: true,
  createBy: 'ADMIN',
  editBy: 'ADMIN',
  isActive: (rate) => rate.isActive !== false,
  dateFilter: { label: 'Latest rates on', path: (date) => `/api/exchange-rates/latest/${date}` },
  columns: [
    {
      key: 'pair',
      header: 'Pair',
      value: (rate) => `${rate.currencyFrom?.code ?? '?'} → ${rate.currencyTo?.code ?? '?'}`,
      role: 'title',
      nowrap: true,
    },
    {
      key: 'date',
      header: 'Date',
      value: (rate) => formatDate(rate.exchangeDate),
      role: 'subtitle',
    },
    {
      key: 'rate',
      header: 'Rate',
      value: (rate) => formatRate(rate.rate),
      align: 'end',
      role: 'trailing',
    },
    { key: 'source', header: 'Source', value: (rate) => rate.source },
    { key: 'status', header: 'Status', value: activeStatus, role: 'status' },
  ],
  fields: [
    { key: 'exchangeDate', label: 'Date', type: 'date', required: true },
    { key: 'rate', label: 'Rate', type: 'number', required: true, min: MIN_RATE },
    {
      key: 'currencyFromId',
      label: 'From',
      type: 'select',
      required: true,
      options: currencyOptions,
    },
    { key: 'currencyToId', label: 'To', type: 'select', required: true, options: currencyOptions },
    {
      key: 'source',
      label: 'Source',
      type: 'text',
      required: true,
      maxLength: 100,
      defaultValue: 'MANUAL',
    },
    { key: 'sourceUrl', label: 'Source URL', type: 'text', maxLength: 500, wide: true },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true },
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
