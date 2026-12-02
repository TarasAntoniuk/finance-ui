import { InvoiceKind } from './invoice';

export const PURCHASE_INVOICES: InvoiceKind = {
  resource: '/api/purchase-invoices',
  route: '/purchase-invoices',
  title: 'Purchase invoices',
  noun: 'purchase invoice',
  counterpartyField: 'supplierId',
  counterpartyLabel: 'Supplier',
  excludedCounterpartyType: 'CUSTOMER',
  contractType: 'SUPPLIER',
  organizationLabel: 'Buyer organization',
  numberedOnPosting: false,
  unpostMessage:
    'The debt to the supplier is reversed and the invoice returns to draft. Payments allocated to it must be unposted first.',
};

export const SALES_INVOICES: InvoiceKind = {
  resource: '/api/sales-invoices',
  route: '/sales-invoices',
  title: 'Sales invoices',
  noun: 'sales invoice',
  counterpartyField: 'customerId',
  counterpartyLabel: 'Customer',
  excludedCounterpartyType: 'SUPPLIER',
  contractType: 'CUSTOMER',
  organizationLabel: 'Seller organization',
  numberedOnPosting: true,
  unpostMessage:
    "The customer's debt is reversed and the invoice returns to draft; it keeps its number. Receipts allocated to it must be unposted first.",
};
