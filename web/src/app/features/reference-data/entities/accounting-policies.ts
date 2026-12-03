import { activeLocale } from '../../../core/i18n/language';
import { of } from 'rxjs';
import { Schemas } from '../../../core/api/models';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { currencyOptions, enumOptions, organizationOptions } from '../entity/lookup-options';

type AccountingPolicy = Schemas['AccountingPolicyResponseDto'] & { readonly id: number };

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

const MONTHS_IN_YEAR = 12;

const monthOptions = () =>
  of(
    Array.from({ length: MONTHS_IN_YEAR }, (_, index) => ({
      value: index + 1,
      label: new Date(2000, index, 1).toLocaleString(activeLocale(), { month: 'long' }),
    })),
  );

export const DEPRECIATION_METHODS = {
  STRAIGHT_LINE: 'Straight line',
  DECLINING_BALANCE: 'Declining balance',
  DOUBLE_DECLINING_BALANCE: 'Double declining balance',
  SUM_OF_YEARS_DIGITS: "Sum of years' digits",
  UNITS_OF_PRODUCTION: 'Units of production',
};
export const INVENTORY_METHODS = {
  FIFO: 'FIFO',
  LIFO: 'LIFO',
  WEIGHTED_AVERAGE: 'Weighted average',
};
export const REVENUE_METHODS = { ACCRUAL: 'Accrual', CASH: 'Cash' };
export const VAT_METHODS = { INVOICE: 'On invoice', PAYMENT: 'On payment' };

const label = (labels: Readonly<Record<string, string>>, value: string | undefined) =>
  value ? (labels[value] ?? value) : '—';

export const ACCOUNTING_POLICIES = defineEntity<AccountingPolicy>({
  title: 'Accounting policies',
  noun: 'accounting policy',
  resource: '/api/accounting-policies',
  paged: true,
  createBy: 'WRITER',
  editBy: 'WRITER',
  isActive: (policy) => policy.isActive !== false,
  columns: [
    {
      key: 'organization',
      header: 'Organization',
      value: (policy) => policy.organization?.name ?? '—',
      role: 'title',
    },
    { key: 'year', header: 'Year', value: (policy) => String(policy.year), role: 'trailing' },
    { key: 'currency', header: 'Currency', value: (policy) => policy.currency?.code ?? '—' },
    {
      key: 'revenue',
      header: 'Revenue',
      value: (policy) => label(REVENUE_METHODS, policy.revenueRecognitionMethod),
      role: 'subtitle',
    },
    {
      key: 'vat',
      header: 'VAT',
      value: (policy) => label(VAT_METHODS, policy.vatAccountingMethod),
    },
    { key: 'status', header: 'Status', value: activeStatus, role: 'status' },
  ],
  fields: [
    {
      key: 'organizationId',
      label: 'Organization',
      type: 'select',
      required: true,
      options: organizationOptions,
      wide: true,
    },
    { key: 'year', label: 'Year', type: 'number', required: true, min: MIN_YEAR, max: MAX_YEAR },
    {
      key: 'currencyId',
      label: 'Currency',
      type: 'select',
      required: true,
      options: currencyOptions,
    },
    {
      key: 'fiscalYearStartMonth',
      label: 'Fiscal year starts',
      type: 'select',
      options: monthOptions,
    },
    {
      key: 'revenueRecognitionMethod',
      label: 'Revenue recognition',
      type: 'select',
      options: enumOptions(REVENUE_METHODS),
    },
    {
      key: 'vatAccountingMethod',
      label: 'VAT accounting',
      type: 'select',
      options: enumOptions(VAT_METHODS),
    },
    {
      key: 'depreciationMethod',
      label: 'Depreciation',
      type: 'select',
      options: enumOptions(DEPRECIATION_METHODS),
    },
    {
      key: 'inventoryValuationMethod',
      label: 'Inventory valuation',
      type: 'select',
      options: enumOptions(INVENTORY_METHODS),
    },
    { key: 'notes', label: 'Notes', type: 'textarea' },
    { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true },
  ],
  toFormValue: (policy) => ({
    organizationId: policy.organization?.id,
    year: policy.year,
    currencyId: policy.currency?.id,
    fiscalYearStartMonth: policy.fiscalYearStartMonth,
    revenueRecognitionMethod: policy.revenueRecognitionMethod,
    vatAccountingMethod: policy.vatAccountingMethod,
    depreciationMethod: policy.depreciationMethod,
    inventoryValuationMethod: policy.inventoryValuationMethod,
    notes: policy.notes,
    isActive: policy.isActive !== false,
  }),
});
