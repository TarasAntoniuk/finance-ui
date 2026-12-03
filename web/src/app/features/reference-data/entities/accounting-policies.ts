import { of } from 'rxjs';
import { Schemas } from '../../../core/api/models';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { currencyOptions, enumOptions, organizationOptions } from '../entity/lookup-options';
import { translate } from '../../../core/i18n/translate';
import { activeLocale } from '../../../core/i18n/language';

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
  STRAIGHT_LINE: translate('referenceData.accountingPolicies.depreciationMethods.STRAIGHT_LINE'),
  DECLINING_BALANCE: translate(
    'referenceData.accountingPolicies.depreciationMethods.DECLINING_BALANCE',
  ),
  DOUBLE_DECLINING_BALANCE: translate(
    'referenceData.accountingPolicies.depreciationMethods.DOUBLE_DECLINING_BALANCE',
  ),
  SUM_OF_YEARS_DIGITS: translate(
    'referenceData.accountingPolicies.depreciationMethods.SUM_OF_YEARS_DIGITS',
  ),
  UNITS_OF_PRODUCTION: translate(
    'referenceData.accountingPolicies.depreciationMethods.UNITS_OF_PRODUCTION',
  ),
};
export const INVENTORY_METHODS = {
  FIFO: 'FIFO',
  LIFO: 'LIFO',
  WEIGHTED_AVERAGE: translate('referenceData.accountingPolicies.inventoryMethods.WEIGHTED_AVERAGE'),
};
export const REVENUE_METHODS = {
  ACCRUAL: translate('referenceData.accountingPolicies.revenueMethods.ACCRUAL'),
  CASH: translate('referenceData.accountingPolicies.revenueMethods.CASH'),
};
export const VAT_METHODS = {
  INVOICE: translate('referenceData.accountingPolicies.vatMethods.INVOICE'),
  PAYMENT: translate('referenceData.accountingPolicies.vatMethods.PAYMENT'),
};

const label = (labels: Readonly<Record<string, string>>, value: string | undefined) =>
  value ? (labels[value] ?? value) : '—';

export const ACCOUNTING_POLICIES = defineEntity<AccountingPolicy>({
  title: translate('referenceData.accountingPolicies.title'),
  texts: 'referenceData.accountingPolicies',
  resource: '/api/accounting-policies',
  paged: true,
  createBy: 'WRITER',
  editBy: 'WRITER',
  isActive: (policy) => policy.isActive !== false,
  columns: [
    {
      key: 'organization',
      header: translate('field.organization'),
      value: (policy) => policy.organization?.name ?? '—',
      role: 'title',
    },
    {
      key: 'year',
      header: translate('fields.year'),
      value: (policy) => String(policy.year),
      role: 'trailing',
    },
    {
      key: 'currency',
      header: translate('field.currency'),
      value: (policy) => policy.currency?.code ?? '—',
    },
    {
      key: 'revenue',
      header: translate('referenceData.accountingPolicies.revenue'),
      value: (policy) => label(REVENUE_METHODS, policy.revenueRecognitionMethod),
      role: 'subtitle',
    },
    {
      key: 'vat',
      header: translate('fields.vat'),
      value: (policy) => label(VAT_METHODS, policy.vatAccountingMethod),
    },
    { key: 'status', header: translate('field.status'), value: activeStatus, role: 'status' },
  ],
  fields: [
    {
      key: 'organizationId',
      label: translate('field.organization'),
      type: 'select',
      required: true,
      options: organizationOptions,
      wide: true,
    },
    {
      key: 'year',
      label: translate('fields.year'),
      type: 'number',
      required: true,
      min: MIN_YEAR,
      max: MAX_YEAR,
    },
    {
      key: 'currencyId',
      label: translate('field.currency'),
      type: 'select',
      required: true,
      options: currencyOptions,
    },
    {
      key: 'fiscalYearStartMonth',
      label: translate('referenceData.accountingPolicies.fiscalYearStarts'),
      type: 'select',
      options: monthOptions,
    },
    {
      key: 'revenueRecognitionMethod',
      label: translate('referenceData.accountingPolicies.revenueRecognition'),
      type: 'select',
      options: enumOptions(REVENUE_METHODS),
    },
    {
      key: 'vatAccountingMethod',
      label: translate('referenceData.accountingPolicies.vatAccounting'),
      type: 'select',
      options: enumOptions(VAT_METHODS),
    },
    {
      key: 'depreciationMethod',
      label: translate('referenceData.accountingPolicies.depreciation'),
      type: 'select',
      options: enumOptions(DEPRECIATION_METHODS),
    },
    {
      key: 'inventoryValuationMethod',
      label: translate('referenceData.accountingPolicies.inventoryValuation'),
      type: 'select',
      options: enumOptions(INVENTORY_METHODS),
    },
    { key: 'notes', label: translate('fields.notes'), type: 'textarea' },
    { key: 'isActive', label: translate('fields.active'), type: 'checkbox', defaultValue: true },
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
