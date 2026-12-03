import { Contract } from '../../../core/api/models';
import { formatDate } from '../../../shared/format/date-time';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { counterpartyOptions, currencyOptions, enumOptions } from '../entity/lookup-options';
import { translate } from '../../../core/i18n/translate';

export const CONTRACT_TYPE_LABELS: Readonly<Record<string, string>> = {
  SUPPLIER: translate('referenceData.contracts.types.SUPPLIER'),
  CUSTOMER: translate('referenceData.contracts.types.CUSTOMER'),
};

const MAX_NUMBER = 50;
const MAX_DESCRIPTION = 1000;

/** Counterparty, type and currency are fixed once a contract exists; the server refuses a change. */
export const CONTRACTS = defineEntity<Contract>({
  title: translate('referenceData.contracts.title'),
  texts: 'referenceData.contracts',
  resource: '/api/contracts',
  paged: true,
  createBy: 'WRITER',
  editBy: 'WRITER',
  isActive: (contract) => contract.isActive !== false,
  listFilters: { activeOnly: true },
  columns: [
    {
      key: 'number',
      header: translate('fields.number'),
      value: (contract) => contract.number ?? '—',
      role: 'title',
    },
    {
      key: 'counterparty',
      header: translate('field.counterparty'),
      value: (contract) => contract.counterpartyName ?? '—',
      role: 'subtitle',
    },
    {
      key: 'type',
      header: translate('field.type'),
      value: (contract) => (contract.type ? CONTRACT_TYPE_LABELS[contract.type] : '—'),
    },
    {
      key: 'date',
      header: translate('field.date'),
      value: (contract) => formatDate(contract.contractDate),
      role: 'trailing',
      nowrap: true,
    },
    {
      key: 'currency',
      header: translate('field.currency'),
      value: (contract) =>
        contract.currencyCode ?? translate('referenceData.contracts.anyCurrency'),
    },
    { key: 'status', header: translate('field.status'), value: activeStatus, role: 'status' },
  ],
  fields: [
    {
      key: 'counterpartyId',
      label: translate('field.counterparty'),
      type: 'select',
      required: true,
      fixedOnEdit: true,
      wide: true,
      options: counterpartyOptions,
    },
    {
      key: 'type',
      label: translate('field.type'),
      type: 'select',
      required: true,
      fixedOnEdit: true,
      defaultValue: 'SUPPLIER',
      options: enumOptions(CONTRACT_TYPE_LABELS),
      hint: translate('referenceData.contracts.typeHint'),
    },
    {
      key: 'number',
      label: translate('fields.number'),
      type: 'text',
      required: true,
      maxLength: MAX_NUMBER,
    },
    {
      key: 'contractDate',
      label: translate('referenceData.contracts.dateSigned'),
      type: 'date',
      required: true,
    },
    {
      key: 'currencyId',
      label: translate('field.currency'),
      type: 'select',
      fixedOnEdit: true,
      options: currencyOptions,
      hint: translate('referenceData.contracts.currencyHint'),
    },
    {
      key: 'description',
      label: translate('field.description'),
      type: 'textarea',
      maxLength: MAX_DESCRIPTION,
    },
  ],
  toFormValue: (contract) => ({
    counterpartyId: contract.counterpartyId,
    type: contract.type,
    number: contract.number,
    contractDate: contract.contractDate,
    currencyId: contract.currencyId,
    description: contract.description,
  }),
});
