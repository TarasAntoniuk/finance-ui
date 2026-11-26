import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { injectApiUrl } from '../../../core/api/api-url';
import { DocumentStatus, Page, PageRequest } from '../../../core/api/models';
import { pageParams, toPage } from '../../../core/api/page';
import { BankPayment, BankPaymentRequest } from './bank-payment';

const RESOURCE = '/api/v1/bank-payments';

interface RawPaymentPage {
  readonly content?: readonly BankPayment[];
}

@Injectable({ providedIn: 'root' })
export class BankPaymentsApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  list(request: PageRequest, status?: DocumentStatus): Observable<Page<BankPayment>> {
    const path = status ? `${RESOURCE}/status/${status}` : RESOURCE;
    return this.http
      .get<RawPaymentPage>(this.url(path), { params: pageParams(request) })
      .pipe(map((raw) => toPage(raw)));
  }

  get(id: number): Observable<BankPayment> {
    return this.http.get<BankPayment>(this.url(`${RESOURCE}/${id}`));
  }

  create(payment: BankPaymentRequest): Observable<BankPayment> {
    return this.http.post<BankPayment>(this.url(RESOURCE), payment);
  }

  update(id: number, payment: BankPaymentRequest): Observable<BankPayment> {
    return this.http.put<BankPayment>(this.url(`${RESOURCE}/${id}`), payment);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(this.url(`${RESOURCE}/${id}`));
  }

  post(id: number): Observable<BankPayment> {
    return this.http.post<BankPayment>(this.url(`${RESOURCE}/${id}/post`), null);
  }

  unpost(id: number): Observable<BankPayment> {
    return this.http.post<BankPayment>(this.url(`${RESOURCE}/${id}/unpost`), null);
  }
}
