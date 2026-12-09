import { InjectionToken } from '@angular/core';
import { ContractType, DocumentStatus, Schemas, VatCategory } from '../../core/api/models';
import { translate } from '../../core/i18n/translate';

type PurchaseResponse = Schemas['PurchaseInvoiceResponse'];
type PurchaseSummary = Schemas['PurchaseInvoiceSummary'];
/** Sales only: the warehouse and the reservation, so list rows can offer reserve or release. */
type SalesStock = Pick<Schemas['SalesInvoiceSummary'], 'warehouseId' | 'reserved'>;
type PurchaseRequest = Schemas['PurchaseInvoiceRequest'];
/** Sales only: the cost of the goods issued FIFO, set on posting. */
type CostOfGoods = Pick<Schemas['SalesInvoiceResponse'], 'costOfGoods'>;
/** Sales only: whether the draft holds its goods in the warehouse. */
type Reservation = Pick<Schemas['SalesInvoiceResponse'], 'reserved'>;
type CounterpartyFields = 'supplierId' | 'supplierName' | 'supplierInvoiceNumber';

/** The counterparty and the number in one shape; the API layer maps the kind's own fields. */
interface InvoiceIdentity {
  readonly id: number;
  readonly status: DocumentStatus;
  readonly counterpartyId?: number;
  readonly counterpartyName?: string;
  /** Purchases: the supplier's number. Sales: ours, empty until the first posting. */
  readonly number?: string;
}

/**
 * A purchase or a sales invoice. The two DTOs differ only in how they name the counterparty and
 * the number, so the app works with one shape.
 */
export type Invoice = Omit<PurchaseResponse, CounterpartyFields | 'id' | 'status' | 'lines'> &
  InvoiceIdentity &
  CostOfGoods &
  Reservation & { readonly lines?: InvoiceLine[] };
export type InvoiceSummary = Omit<PurchaseSummary, CounterpartyFields | 'id' | 'status'> &
  InvoiceIdentity &
  SalesStock;
export type InvoiceLine = Schemas['PurchaseInvoiceLineResponse'] &
  Pick<Schemas['SalesInvoiceLineResponse'], 'costOfGoods'>;
export type InvoiceLineRequest = Schemas['PurchaseInvoiceLineRequest'];
export type InvoiceRequest = Omit<PurchaseRequest, 'supplierId' | 'supplierInvoiceNumber'> & {
  readonly counterpartyId: number;
  /** Purchases only; sales invoices are numbered by the server. */
  readonly number?: string;
};
export type VatGroup = Schemas['VatBreakdown'] & {
  readonly category: VatCategory;
  readonly rate: number;
  readonly taxableAmount: number;
  readonly vatAmount: number;
};

export interface InvoiceFilter {
  readonly counterpartyId?: number;
  readonly status?: DocumentStatus;
}

export interface InvoiceKind {
  readonly resource: string;
  /** App route of the list; the editor lives under it. */
  readonly route: string;
  readonly title: string;
  readonly createTitle: string;
  /** Request and filter field naming the counterparty. */
  readonly counterpartyField: 'supplierId' | 'customerId';
  readonly counterpartyLabel: string;
  /** Counterparties of this type cannot be on the invoice, so they are not offered. */
  readonly excludedCounterpartyType: 'CUSTOMER' | 'SUPPLIER';
  readonly contractType: ContractType;
  readonly organizationLabel: string;
  /** What the warehouse does with the goods lines of this kind. */
  readonly warehouseHint: string;
  /** True when the server numbers the invoice on its first posting; false when the user types it. */
  readonly numberedOnPosting: boolean;
  /** True when a draft can hold its goods in the warehouse until posting. */
  readonly reservesStock: boolean;
  readonly unpostMessage: string;
}

export const INVOICE_KIND = new InjectionToken<InvoiceKind>('INVOICE_KIND');

export const MAX_INVOICE_LINES = 500;

export function invoiceTitle(invoice: { readonly number?: string }): string {
  return invoice.number
    ? translate('invoices.numbered', { number: invoice.number })
    : translate('invoices.untitled');
}

export type InvoiceAction = 'edit' | 'post' | 'unpost' | 'delete' | 'reserve' | 'release';

export interface InvoicePermissions {
  readonly canWrite: boolean;
  readonly isAdmin: boolean;
}

interface ActionSubject {
  readonly status: DocumentStatus;
  readonly number?: string;
  /** Sales only; purchases leave it out. */
  readonly reserved?: boolean;
  readonly warehouseId?: number;
}

/**
 * DRAFT: edit, post, delete (admins); POSTED: unpost. A sales invoice that once got a number
 * cannot be deleted, so the series stays without gaps. A sales draft with a warehouse can also
 * reserve its goods, or release them.
 */
export function invoiceActions(
  kind: InvoiceKind,
  invoice: ActionSubject,
  { canWrite, isAdmin }: InvoicePermissions,
): readonly InvoiceAction[] {
  if (!canWrite) {
    return [];
  }
  if (invoice.status === 'POSTED') {
    return ['unpost'];
  }
  if (invoice.status !== 'DRAFT') {
    return [];
  }
  const deletable = isAdmin && !(kind.numberedOnPosting && invoice.number);
  return [
    'edit',
    'post',
    ...reservationActions(kind, invoice),
    ...(deletable ? (['delete'] as const) : []),
  ];
}

function reservationActions(kind: InvoiceKind, invoice: ActionSubject): InvoiceAction[] {
  if (!kind.reservesStock || invoice.reserved === undefined || !invoice.warehouseId) {
    return [];
  }
  return [invoice.reserved ? 'release' : 'reserve'];
}

export const INVOICE_ACTION_LABELS: Readonly<
  Record<InvoiceAction, { label: string; icon: string }>
> = {
  edit: { label: translate('action.edit'), icon: 'edit' },
  post: { label: translate('action.post'), icon: 'task_alt' },
  unpost: { label: translate('action.unpost'), icon: 'undo' },
  delete: { label: translate('action.delete'), icon: 'delete' },
  reserve: { label: translate('action.reserve'), icon: 'inventory' },
  release: { label: translate('action.release'), icon: 'lock_open' },
};
