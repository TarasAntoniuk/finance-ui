import { DocumentStatus, Schemas, VatCategory } from '../../../core/api/models';

export type PurchaseInvoice = Schemas['PurchaseInvoiceResponse'] & {
  readonly id: number;
  readonly status: DocumentStatus;
};
export type PurchaseInvoiceSummary = Schemas['PurchaseInvoiceSummary'] & {
  readonly id: number;
  readonly status: DocumentStatus;
};
export type PurchaseInvoiceLine = Schemas['PurchaseInvoiceLineResponse'];
export type PurchaseInvoiceRequest = Schemas['PurchaseInvoiceRequest'];
export type PurchaseInvoiceLineRequest = Schemas['PurchaseInvoiceLineRequest'];
export type VatGroup = Schemas['VatBreakdown'] & {
  readonly category: VatCategory;
  readonly rate: number;
  readonly taxableAmount: number;
  readonly vatAmount: number;
};

export interface PurchaseInvoiceFilter {
  readonly supplierId?: number;
  readonly status?: DocumentStatus;
}

export const MAX_INVOICE_LINES = 500;

export const PURCHASE_INVOICES_ROUTE = '/purchase-invoices';

/** The user-visible invoice name: the supplier's own number, which is what people search for. */
export function invoiceTitle(invoice: { readonly supplierInvoiceNumber?: string }): string {
  return invoice.supplierInvoiceNumber ? `Invoice ${invoice.supplierInvoiceNumber}` : 'Invoice';
}

export type InvoiceAction = 'edit' | 'post' | 'unpost' | 'delete';

export interface InvoicePermissions {
  readonly canWrite: boolean;
  readonly isAdmin: boolean;
}

/** DRAFT: edit, post, delete (admins); POSTED: unpost. */
export function invoiceActions(
  status: DocumentStatus,
  { canWrite, isAdmin }: InvoicePermissions,
): readonly InvoiceAction[] {
  if (!canWrite) {
    return [];
  }
  if (status === 'POSTED') {
    return ['unpost'];
  }
  if (status !== 'DRAFT') {
    return [];
  }
  return isAdmin ? ['edit', 'post', 'delete'] : ['edit', 'post'];
}

export const INVOICE_ACTION_LABELS: Readonly<
  Record<InvoiceAction, { label: string; icon: string }>
> = {
  edit: { label: 'Edit', icon: 'edit' },
  post: { label: 'Post', icon: 'task_alt' },
  unpost: { label: 'Unpost', icon: 'undo' },
  delete: { label: 'Delete', icon: 'delete' },
};
