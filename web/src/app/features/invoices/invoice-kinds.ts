import { InvoiceKind } from './invoice';
import { translate } from '../../core/i18n/translate';

export const PURCHASE_INVOICES: InvoiceKind = {
  resource: '/api/purchase-invoices',
  route: '/purchase-invoices',
  title: translate('invoices.purchase.title'),
  createTitle: translate('invoices.purchase.create'),
  counterpartyField: 'supplierId',
  counterpartyLabel: translate('invoices.purchase.counterparty'),
  excludedCounterpartyType: 'CUSTOMER',
  contractType: 'SUPPLIER',
  organizationLabel: translate('invoices.purchase.organization'),
  warehouseHint: translate('invoices.purchase.warehouseHint'),
  numberedOnPosting: false,
  reservesStock: false,
  unpostMessage: translate('invoices.purchase.unpostMessage'),
};

export const SALES_INVOICES: InvoiceKind = {
  resource: '/api/sales-invoices',
  route: '/sales-invoices',
  title: translate('invoices.sales.title'),
  createTitle: translate('invoices.sales.create'),
  counterpartyField: 'customerId',
  counterpartyLabel: translate('invoices.sales.counterparty'),
  excludedCounterpartyType: 'SUPPLIER',
  contractType: 'CUSTOMER',
  organizationLabel: translate('invoices.sales.organization'),
  warehouseHint: translate('invoices.sales.warehouseHint'),
  numberedOnPosting: true,
  reservesStock: true,
  unpostMessage: translate('invoices.sales.unpostMessage'),
};
