import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { injectApiUrl } from '../../core/api/api-url';
import { Page, PageRequest, Schemas } from '../../core/api/models';
import { pageParams, toPage } from '../../core/api/page';

export type PurchaseOrder = Schemas['PurchaseOrderResponse'] & { readonly id: number };
export type PurchaseOrderLine = Schemas['PurchaseOrderLineResponse'];
export type PurchaseOrderSummary = Schemas['PurchaseOrderSummary'] & { readonly id: number };
export type PurchaseOrderRequest = Schemas['PurchaseOrderRequest'];
export type PurchaseOrderLineRequest = Schemas['PurchaseOrderLineRequest'];
export type PurchaseOrderStatus = NonNullable<PurchaseOrderSummary['status']>;
export type IncomingGoods = Schemas['IncomingGoodsLine'];

export interface PurchaseOrderFilter {
  readonly supplierId?: number;
  readonly status?: PurchaseOrderStatus;
}

export interface IncomingQuery {
  readonly organizationId?: number | null;
  readonly warehouseId?: number | null;
  readonly itemId?: number | null;
}

/** Orders to suppliers: confirmed ones fix prices and delivery dates, and their goods are expected. */
export const PURCHASE_ORDERS_ROUTE = '/purchase-orders';
const RESOURCE = '/api/purchase-orders';

@Injectable({ providedIn: 'root' })
export class PurchaseOrdersApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  list(
    request: PageRequest,
    filter: PurchaseOrderFilter = {},
  ): Observable<Page<PurchaseOrderSummary>> {
    let params = pageParams(request);
    if (filter.supplierId !== undefined) {
      params = params.set('supplierId', filter.supplierId);
    }
    if (filter.status) {
      params = params.set('status', filter.status);
    }
    return this.http
      .get<Schemas['PageResponsePurchaseOrderSummary']>(this.url(RESOURCE), { params })
      .pipe(map((raw) => toPage(raw) as Page<PurchaseOrderSummary>));
  }

  get(id: number): Observable<PurchaseOrder> {
    return this.http.get<PurchaseOrder>(this.url(`${RESOURCE}/${id}`));
  }

  create(request: PurchaseOrderRequest): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(this.url(RESOURCE), request);
  }

  update(id: number, request: PurchaseOrderRequest): Observable<PurchaseOrder> {
    return this.http.put<PurchaseOrder>(this.url(`${RESOURCE}/${id}`), request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(this.url(`${RESOURCE}/${id}`));
  }

  confirm(id: number): Observable<PurchaseOrder> {
    return this.change(id, 'confirm');
  }

  unconfirm(id: number): Observable<PurchaseOrder> {
    return this.change(id, 'unconfirm');
  }

  close(id: number): Observable<PurchaseOrder> {
    return this.change(id, 'close');
  }

  reopen(id: number): Observable<PurchaseOrder> {
    return this.change(id, 'reopen');
  }

  /** Goods of confirmed orders not received yet, soonest first. */
  incoming(query: IncomingQuery): Observable<IncomingGoods[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== null && value !== undefined) {
        params = params.set(key, value);
      }
    }
    return this.http.get<IncomingGoods[]>(this.url(`${RESOURCE}/incoming`), { params });
  }

  private change(id: number, action: string): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(this.url(`${RESOURCE}/${id}/${action}`), null);
  }
}
