import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { injectApiUrl } from '../../../core/api/api-url';
import { Counterparty, Page, PageRequest, Schemas } from '../../../core/api/models';
import { pageParams, toPage } from '../../../core/api/page';

const RESOURCE = '/api/counterparties';

export type CounterpartyRequest = Schemas['CounterpartyRequestDto'];
export type CounterpartyType = CounterpartyRequest['type'];

@Injectable({ providedIn: 'root' })
export class CounterpartiesApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  list(request: PageRequest): Observable<Page<Counterparty>> {
    return this.http
      .get<Schemas['PageResponseCounterpartyResponseDto']>(this.url(RESOURCE), {
        params: pageParams(request),
      })
      .pipe(map((raw) => toPage(raw) as Page<Counterparty>));
  }

  create(counterparty: CounterpartyRequest): Observable<Counterparty> {
    return this.http.post<Counterparty>(this.url(RESOURCE), counterparty);
  }

  update(id: number, counterparty: CounterpartyRequest): Observable<Counterparty> {
    return this.http.put<Counterparty>(this.url(`${RESOURCE}/${id}`), counterparty);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(this.url(`${RESOURCE}/${id}`));
  }

  activate(id: number): Observable<unknown> {
    return this.http.patch(this.url(`${RESOURCE}/${id}/activate`), null);
  }

  deactivate(id: number): Observable<unknown> {
    return this.http.patch(this.url(`${RESOURCE}/${id}/deactivate`), null);
  }
}
