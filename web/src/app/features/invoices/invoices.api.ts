import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { injectApiUrl } from '../../../core/api/api-url';
import { Page, PageRequest, Schemas } from '../../../core/api/models';
import { pageParams, toPage } from '../../../core/api/page';
import {
  PurchaseInvoice,
  PurchaseInvoiceFilter,
  PurchaseInvoiceRequest,
  PurchaseInvoiceSummary,
} from './purchase-invoice';

const RESOURCE = '/api/purchase-invoices';

@Injectable({ providedIn: 'root' })
export class PurchaseInvoicesApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  list(
    request: PageRequest,
    filter: PurchaseInvoiceFilter = {},
  ): Observable<Page<PurchaseInvoiceSummary>> {
    return this.http
      .get<Schemas['PageResponsePurchaseInvoiceSummary']>(this.url(RESOURCE), {
        params: withFilter(pageParams(request), filter),
      })
      .pipe(map((raw) => toPage(raw) as Page<PurchaseInvoiceSummary>));
  }

  get(id: number): Observable<PurchaseInvoice> {
    return this.http.get<PurchaseInvoice>(this.url(`${RESOURCE}/${id}`));
  }

  create(request: PurchaseInvoiceRequest): Observable<PurchaseInvoice> {
    return this.http.post<PurchaseInvoice>(this.url(RESOURCE), request);
  }

  update(id: number, request: PurchaseInvoiceRequest): Observable<PurchaseInvoice> {
    return this.http.put<PurchaseInvoice>(this.url(`${RESOURCE}/${id}`), request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(this.url(`${RESOURCE}/${id}`));
  }

  post(id: number): Observable<unknown> {
    return this.http.post(this.url(`${RESOURCE}/${id}/post`), null);
  }

  unpost(id: number): Observable<unknown> {
    return this.http.post(this.url(`${RESOURCE}/${id}/unpost`), null);
  }
}

function withFilter(params: HttpParams, { supplierId, status }: PurchaseInvoiceFilter): HttpParams {
  const bySupplier = supplierId ? params.set('supplierId', supplierId) : params;
  return status ? bySupplier.set('status', status) : bySupplier;
}
