import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { injectApiUrl } from '../../core/api/api-url';
import { Schemas } from '../../core/api/models';
import { Period } from '../reports/period';

const REPORTS = '/api/inventory/reports';

export type StockDimension = NonNullable<Schemas['StockBalanceReport']['groupBy']>[number];
export type StockBalanceReport = Schemas['StockBalanceReport'];
export type StockBalanceLine = Schemas['StockBalanceLine'];
export type StockTurnoverReport = Schemas['StockTurnoverReport'];
export type StockTurnoverLine = Schemas['StockTurnoverLine'];
export type StockAvailabilityLine = Schemas['StockAvailabilityLine'];

/** What both stock reports are narrowed and grouped by. */
export interface StockQuery {
  /** Required for ADMIN; other users always get their own organization. */
  readonly organizationId: number | null;
  readonly warehouseId: number | null;
  readonly itemId: number | null;
  readonly groupBy: readonly StockDimension[];
}

@Injectable({ providedIn: 'root' })
export class StockApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  /** Quantity and cost at the end of `date`. */
  balances(date: string, query: StockQuery): Observable<StockBalanceReport> {
    return this.http.get<StockBalanceReport>(this.url(`${REPORTS}/balances`), {
      params: withQuery(new HttpParams().set('date', date), query),
    });
  }

  /** Current on hand, reserved by drafts and free, per warehouse and item; ignores the grouping. */
  availability(query: StockQuery): Observable<readonly StockAvailabilityLine[]> {
    return this.http.get<readonly StockAvailabilityLine[]>(this.url('/api/inventory/stock'), {
      params: withFilters(new HttpParams(), query),
    });
  }

  /** Opening, received, issued and closing for a period, both dates inclusive. */
  turnovers(period: Period, query: StockQuery): Observable<StockTurnoverReport> {
    const params = new HttpParams().set('from', period.start).set('to', period.end);
    return this.http.get<StockTurnoverReport>(this.url(`${REPORTS}/turnovers`), {
      params: withQuery(params, query),
    });
  }
}

function withQuery(params: HttpParams, query: StockQuery): HttpParams {
  return withFilters(params, query).appendAll({ groupBy: [...query.groupBy] });
}

function withFilters(params: HttpParams, query: StockQuery): HttpParams {
  const optional: Readonly<Record<string, number | null>> = {
    organizationId: query.organizationId,
    warehouseId: query.warehouseId,
    itemId: query.itemId,
  };
  return Object.entries(optional).reduce(
    (result, [name, value]) => (value === null ? result : result.set(name, value)),
    params,
  );
}
