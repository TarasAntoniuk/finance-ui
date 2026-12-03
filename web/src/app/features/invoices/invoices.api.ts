import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { injectApiUrl } from '../../core/api/api-url';
import { Page, PageRequest } from '../../core/api/models';
import { pageParams, toPage } from '../../core/api/page';
import { Invoice, InvoiceFilter, InvoiceKind, InvoiceRequest, InvoiceSummary } from './invoice';

/** Either DTO as it arrives: purchases name the supplier, sales the customer. */
interface RawInvoice {
  readonly supplierId?: number;
  readonly supplierName?: string;
  readonly supplierInvoiceNumber?: string;
  readonly customerId?: number;
  readonly customerName?: string;
  readonly number?: string;
}

/** CRUD and posting for both invoice kinds; maps their DTOs to and from one shape. */
@Injectable({ providedIn: 'root' })
export class InvoicesApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  list(
    kind: InvoiceKind,
    request: PageRequest,
    filter: InvoiceFilter = {},
  ): Observable<Page<InvoiceSummary>> {
    return this.http
      .get<{ content?: RawInvoice[] }>(this.url(kind.resource), {
        params: withFilter(kind, pageParams(request), filter),
      })
      .pipe(
        map((raw) => {
          const page = toPage(raw);
          return { ...page, content: page.content.map(fromServer<InvoiceSummary>) };
        }),
      );
  }

  get(kind: InvoiceKind, id: number): Observable<Invoice> {
    return this.http
      .get<RawInvoice>(this.url(`${kind.resource}/${id}`))
      .pipe(map(fromServer<Invoice>));
  }

  create(kind: InvoiceKind, request: InvoiceRequest): Observable<Invoice> {
    return this.http
      .post<RawInvoice>(this.url(kind.resource), toServer(kind, request))
      .pipe(map(fromServer<Invoice>));
  }

  update(kind: InvoiceKind, id: number, request: InvoiceRequest): Observable<Invoice> {
    return this.http
      .put<RawInvoice>(this.url(`${kind.resource}/${id}`), toServer(kind, request))
      .pipe(map(fromServer<Invoice>));
  }

  delete(kind: InvoiceKind, id: number): Observable<void> {
    return this.http.delete<void>(this.url(`${kind.resource}/${id}`));
  }

  post(kind: InvoiceKind, id: number): Observable<unknown> {
    return this.http.post(this.url(`${kind.resource}/${id}/post`), null);
  }

  unpost(kind: InvoiceKind, id: number): Observable<unknown> {
    return this.http.post(this.url(`${kind.resource}/${id}/unpost`), null);
  }

  /** Holds the draft's goods in its warehouse until posting; sales invoices only. */
  reserve(kind: InvoiceKind, id: number): Observable<unknown> {
    return this.http.post(this.url(`${kind.resource}/${id}/reserve`), null);
  }

  release(kind: InvoiceKind, id: number): Observable<unknown> {
    return this.http.post(this.url(`${kind.resource}/${id}/release`), null);
  }
}

function fromServer<T>(raw: RawInvoice): T {
  const {
    supplierId,
    supplierName,
    supplierInvoiceNumber,
    customerId,
    customerName,
    number,
    ...rest
  } = raw;
  return {
    ...rest,
    counterpartyId: supplierId ?? customerId,
    counterpartyName: supplierName ?? customerName,
    number: supplierInvoiceNumber ?? number,
  } as T;
}

function toServer(kind: InvoiceKind, request: InvoiceRequest): Record<string, unknown> {
  const { counterpartyId, number, ...rest } = request;
  return kind.numberedOnPosting
    ? { ...rest, [kind.counterpartyField]: counterpartyId }
    : { ...rest, [kind.counterpartyField]: counterpartyId, supplierInvoiceNumber: number };
}

function withFilter(
  kind: InvoiceKind,
  params: HttpParams,
  { counterpartyId, status }: InvoiceFilter,
): HttpParams {
  const byCounterparty = counterpartyId
    ? params.set(kind.counterpartyField, counterpartyId)
    : params;
  return status ? byCounterparty.set('status', status) : byCounterparty;
}
