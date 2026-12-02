import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { injectApiUrl } from '../../core/api/api-url';
import { CounterpartyBalance, CounterpartyDebt, OpenItem, SettlementSide } from './settlement';

const RESOURCE = '/api/settlements';

/** Read-only settlement views, scoped by the server to the caller's organization. */
@Injectable({ providedIn: 'root' })
export class SettlementsApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  /** Payables or receivables per counterparty and currency; `organizationId` for admins only. */
  debts(
    side: SettlementSide,
    organizationId: number | null = null,
  ): Observable<readonly CounterpartyDebt[]> {
    return this.http.get<readonly CounterpartyDebt[]>(this.url(`${RESOURCE}/${side.resource}`), {
      params: withOrganization(organizationId),
    });
  }

  /** Balances by counterparty and currency, broken down by contract and open document. */
  balances(
    organizationId: number | null = null,
    counterpartyId: number | null = null,
  ): Observable<readonly CounterpartyBalance[]> {
    const params = withOrganization(organizationId);
    return this.http.get<readonly CounterpartyBalance[]>(this.url(`${RESOURCE}/balances`), {
      params: counterpartyId === null ? params : params.set('counterpartyId', counterpartyId),
    });
  }

  openItems(
    counterpartyId: number,
    organizationId: number | null = null,
  ): Observable<readonly OpenItem[]> {
    return this.http.get<readonly OpenItem[]>(
      this.url(`${RESOURCE}/counterparties/${counterpartyId}/open-items`),
      { params: withOrganization(organizationId) },
    );
  }
}

function withOrganization(organizationId: number | null): HttpParams {
  const params = new HttpParams();
  return organizationId === null ? params : params.set('organizationId', organizationId);
}
