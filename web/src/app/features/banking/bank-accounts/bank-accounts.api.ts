import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { injectApiUrl } from '../../../core/api/api-url';
import { AccountStatus, BankAccount, Schemas } from '../../../core/api/models';

const RESOURCE = '/api/bank-accounts';

export type BankAccountRequest = Schemas['BankAccountRequestDto'];

@Injectable({ providedIn: 'root' })
export class BankAccountsApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  list(): Observable<readonly BankAccount[]> {
    return this.http.get<readonly BankAccount[]>(this.url(RESOURCE));
  }

  create(account: BankAccountRequest): Observable<BankAccount> {
    return this.http.post<BankAccount>(this.url(RESOURCE), account);
  }

  update(id: number, account: BankAccountRequest): Observable<BankAccount> {
    return this.http.put<BankAccount>(this.url(`${RESOURCE}/${id}`), account);
  }

  changeStatus(id: number, status: AccountStatus): Observable<BankAccount> {
    return this.http.patch<BankAccount>(this.url(`${RESOURCE}/${id}/status/${status}`), null);
  }

  setDefault(id: number): Observable<BankAccount> {
    return this.http.patch<BankAccount>(this.url(`${RESOURCE}/${id}/set-default`), null);
  }

  unsetDefault(id: number): Observable<BankAccount> {
    return this.http.patch<BankAccount>(this.url(`${RESOURCE}/${id}/unset-default`), null);
  }
}
