import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { injectApiUrl } from '../../core/api/api-url';
import { Schemas } from '../../core/api/models';
import { Period } from '../reports/period';

const REPORTS = '/api/inventory/reports';
const CSV = 'text/csv';

export type StockDimension = NonNullable<Schemas['StockBalanceReport']['groupBy']>[number];
export type StockBalanceReport = Schemas['StockBalanceReport'];
export type StockBalanceLine = Schemas['StockBalanceLine'];
export type StockTurnoverReport = Schemas['StockTurnoverReport'];
export type StockTurnoverLine = Schemas['StockTurnoverLine'];
export type StockMovementReport = Schemas['StockMovementReport'];
export type StockMovementLine = Schemas['StockMovementLine'];
export type StockAvailabilityLine = Schemas['StockAvailabilityLine'];

/** What the stock reports are narrowed and grouped by. */
export interface StockQuery {
  /** Required for ADMIN; other users always get their own organization. */
  readonly organizationId: number | null;
  readonly warehouseId: number | null;
  readonly itemId: number | null;
  readonly lotId: number | null;
  /** Lots received from this supplier. */
  readonly supplierId: number | null;
  readonly groupBy: readonly StockDimension[];
}

@Injectable({ providedIn: 'root' })
export class StockApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  /** Quantity and cost at the end of `date`. */
  balances(date: string, query: StockQuery): Observable<StockBalanceReport> {
    return this.http.get<StockBalanceReport>(this.url(`${REPORTS}/balances`), {
      params: balanceParams(date, query),
    });
  }

  balancesCsv(date: string, query: StockQuery): Observable<Blob> {
    return this.csv('balances', balanceParams(date, query));
  }

  /** Current on hand, reserved by drafts and free, per warehouse and item; ignores the grouping. */
  availability(query: StockQuery): Observable<readonly StockAvailabilityLine[]> {
    const { organizationId, warehouseId, itemId } = query;
    return this.http.get<readonly StockAvailabilityLine[]>(this.url('/api/inventory/stock'), {
      params: withOptional(new HttpParams(), { organizationId, warehouseId, itemId }),
    });
  }

  /** Opening, received, issued and closing for a period, both dates inclusive. */
  turnovers(period: Period, query: StockQuery): Observable<StockTurnoverReport> {
    return this.http.get<StockTurnoverReport>(this.url(`${REPORTS}/turnovers`), {
      params: turnoverParams(period, query),
    });
  }

  turnoversCsv(period: Period, query: StockQuery): Observable<Blob> {
    return this.csv('turnovers', turnoverParams(period, query));
  }

  /** Every movement of a period, oldest first, with its document; ignores the grouping. */
  movements(period: Period, query: StockQuery): Observable<StockMovementReport> {
    return this.http.get<StockMovementReport>(this.url(`${REPORTS}/movements`), {
      params: withFilters(periodParams(period), query),
    });
  }

  movementsCsv(period: Period, query: StockQuery): Observable<Blob> {
    return this.csv('movements', withFilters(periodParams(period), query));
  }

  private csv(report: string, params: HttpParams): Observable<Blob> {
    return this.http.get(this.url(`${REPORTS}/${report}.csv`), {
      params,
      headers: { Accept: CSV },
      responseType: 'blob',
    });
  }
}

function balanceParams(date: string, query: StockQuery): HttpParams {
  return withGroupBy(withFilters(new HttpParams().set('date', date), query), query);
}

function turnoverParams(period: Period, query: StockQuery): HttpParams {
  return withGroupBy(withFilters(periodParams(period), query), query);
}

function periodParams(period: Period): HttpParams {
  return new HttpParams().set('from', period.start).set('to', period.end);
}

function withGroupBy(params: HttpParams, query: StockQuery): HttpParams {
  return params.appendAll({ groupBy: [...query.groupBy] });
}

function withFilters(params: HttpParams, query: StockQuery): HttpParams {
  const { organizationId, warehouseId, itemId, lotId, supplierId } = query;
  return withOptional(params, { organizationId, warehouseId, itemId, lotId, supplierId });
}

function withOptional(
  params: HttpParams,
  optional: Readonly<Record<string, number | null>>,
): HttpParams {
  return Object.entries(optional).reduce(
    (result, [name, value]) => (value === null ? result : result.set(name, value)),
    params,
  );
}
