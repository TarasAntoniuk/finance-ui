import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { injectApiUrl } from '../../core/api/api-url';
import { Schemas } from '../../core/api/models';
import { Period } from './period';

const REPORTS = '/api/v1/banking/reports';

export type BalanceReport = Schemas['AccountBalanceReportDto'];
export type BalanceItem = Schemas['AccountBalanceItemDto'];
export type TurnoverReport = Schemas['AccountTurnoverReportDto'];
export type TurnoverSummary = Schemas['AccountTurnoverSummaryDto'];
export type TurnoverDetails = Schemas['AccountTurnoverDetailsDTO'];
export type Movement = Schemas['MovementDTO'];

@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  balances(asOfDate: string, organizationId: number | null): Observable<BalanceReport> {
    return this.http.get<BalanceReport>(this.url(`${REPORTS}/account-balances`), {
      params: withOrganization(new HttpParams().set('asOfDate', asOfDate), organizationId),
    });
  }

  turnovers(period: Period, organizationId: number | null): Observable<TurnoverReport> {
    const params = new HttpParams()
      .set('periodType', 'CUSTOM')
      .set('startDate', period.start)
      .set('endDate', period.end);
    return this.http.get<TurnoverReport>(this.url(`${REPORTS}/account-turnovers`), {
      params: withOrganization(params, organizationId),
    });
  }

  turnoverDetails(
    accountId: number,
    period: Period,
    organizationId: number,
  ): Observable<TurnoverDetails> {
    const params = new HttpParams()
      .set('startDate', period.start)
      .set('endDate', period.end)
      .set('organizationId', organizationId);
    return this.http.get<TurnoverDetails>(
      this.url(`${REPORTS}/account-turnovers/${accountId}/details`),
      { params },
    );
  }
}

function withOrganization(params: HttpParams, organizationId: number | null): HttpParams {
  return organizationId === null ? params : params.set('organizationId', organizationId);
}
