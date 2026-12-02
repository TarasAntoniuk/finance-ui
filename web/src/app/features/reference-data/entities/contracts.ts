import { Contract } from '../../../core/api/models';
import { formatDate } from '../../../shared/format/date-time';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { counterpartyOptions, currencyOptions, enumOptions } from '../entity/lookup-options';

export const CONTRACT_TYPE_LABELS: Readonly<Record<string, string>> = {
  SUPPLIER: 'Supplier',
  CUSTOMER: 'Customer',
};

const MAX_NUMBER = 50;
const MAX_DESCRIPTION = 1000;

/** Counterparty, type and currency are fixed once a contract exists; the server refuses a change. */
export const CONTRACTS = defineEntity<Contract>({
  title: 'Contracts',
  noun: 'contract',
  resource: '/api/contracts',
  paged: true,
  createBy: 'WRITER',
  editBy: 'WRITER',
  isActive: (contract) => contract.isActive !== false,
  listFilters: { activeOnly: true },
  columns: [
    {
      key: 'number',
      header: 'Number',
      value: (contract) => contract.number ?? '—',
      role: 'title',
    },
    {
      key: 'counterparty',
      header: 'Counterparty',
      value: (contract) => contract.counterpartyName ?? '—',
      role: 'subtitle',
    },
    {
      key: 'type',
      header: 'Type',
      value: (contract) => (contract.type ? CONTRACT_TYPE_LABELS[contract.type] : '—'),
    },
    {
      key: 'date',
      header: 'Date',
      value: (contract) => formatDate(contract.contractDate),
      role: 'trailing',
      nowrap: true,
    },
    {
      key: 'currency',
      header: 'Currency',
      value: (contract) => contract.currencyCode ?? 'Any',
    },
    { key: 'status', header: 'Status', value: activeStatus, role: 'status' },
  ],
  fields: [
    {
      key: 'counterpartyId',
      label: 'Counterparty',
      type: 'select',
      required: true,
      fixedOnEdit: true,
      wide: true,
      options: counterpartyOptions,
    },
    {
      key: 'type',
      label: 'Type',
      type: 'select',
      required: true,
      fixedOnEdit: true,
      defaultValue: 'SUPPLIER',
      options: enumOptions(CONTRACT_TYPE_LABELS),
      hint: 'Supplier: purchases and payments; customer: sales invoices',
    },
    { key: 'number', label: 'Number', type: 'text', required: true, maxLength: MAX_NUMBER },
    { key: 'contractDate', label: 'Date signed', type: 'date', required: true },
    {
      key: 'currencyId',
      label: 'Currency',
      type: 'select',
      fixedOnEdit: true,
      options: currencyOptions,
      hint: 'Not set: documents in any currency',
    },
    { key: 'description', label: 'Description', type: 'textarea', maxLength: MAX_DESCRIPTION },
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
