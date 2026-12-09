import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { injectApiUrl } from '../../../core/api/api-url';
import { Page, PageRequest, Schemas } from '../../../core/api/models';
import { pageParams, toPage } from '../../../core/api/page';

export type StockTransfer = Schemas['StockTransferResponse'] & { readonly id: number };
export type StockTransferLine = Schemas['StockTransferLineResponse'];
export type StockTransferSummary = Schemas['StockTransferSummary'] & { readonly id: number };
export type StockTransferRequest = Schemas['StockTransferRequest'];

export interface TransferFilter {
  readonly warehouseId?: number;
  readonly status?: StockTransferSummary['status'];
}

/** Moves of goods between warehouses of one organization. */
export const TRANSFERS_ROUTE = '/inventory/transfers';
const RESOURCE = '/api/inventory/transfers';

@Injectable({ providedIn: 'root' })
export class TransfersApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  list(request: PageRequest, filter: TransferFilter = {}): Observable<Page<StockTransferSummary>> {
    let params = pageParams(request);
    if (filter.warehouseId !== undefined) {
      params = params.set('warehouseId', filter.warehouseId);
    }
    if (filter.status) {
      params = params.set('status', filter.status);
    }
    return this.http
      .get<Schemas['PageResponseStockTransferSummary']>(this.url(RESOURCE), { params })
      .pipe(map((raw) => toPage(raw) as Page<StockTransferSummary>));
  }

  get(id: number): Observable<StockTransfer> {
    return this.http.get<StockTransfer>(this.url(`${RESOURCE}/${id}`));
  }

  create(request: StockTransferRequest): Observable<StockTransfer> {
    return this.http.post<StockTransfer>(this.url(RESOURCE), request);
  }

  update(id: number, request: StockTransferRequest): Observable<StockTransfer> {
    return this.http.put<StockTransfer>(this.url(`${RESOURCE}/${id}`), request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(this.url(`${RESOURCE}/${id}`));
  }

  post(id: number): Observable<StockTransfer> {
    return this.http.post<StockTransfer>(this.url(`${RESOURCE}/${id}/post`), null);
  }

  unpost(id: number): Observable<StockTransfer> {
    return this.http.post<StockTransfer>(this.url(`${RESOURCE}/${id}/unpost`), null);
  }
}
