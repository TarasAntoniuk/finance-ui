import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { injectApiUrl } from '../../core/api/api-url';
import {
  Bank,
  BankAccount,
  Contract,
  ContractType,
  Country,
  Counterparty,
  Currency,
  HolderType,
  Item,
  LOOKUP_PAGE_SIZE,
  Organization,
  Schemas,
  Warehouse,
} from '../../core/api/models';
import { pageParams, toPage } from '../../core/api/page';

/** Read-only lists used to fill form selects. */
@Injectable({ providedIn: 'root' })
export class ReferenceDataApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();
  private readonly lookupPage = pageParams({ page: 0, size: LOOKUP_PAGE_SIZE });

  organizations(): Observable<readonly Organization[]> {
    return this.http
      .get<Schemas['PageResponseOrganizationResponseDto']>(this.url('/api/organizations'), {
        params: this.lookupPage,
      })
      .pipe(map((raw) => toPage(raw).content as readonly Organization[]));
  }

  counterparties(): Observable<readonly Counterparty[]> {
    return this.http
      .get<Schemas['PageResponseCounterpartyResponseDto']>(this.url('/api/counterparties'), {
        params: this.lookupPage,
      })
      .pipe(map((raw) => toPage(raw).content as readonly Counterparty[]));
  }

  /** Active catalog items, sorted by name. */
  items(): Observable<readonly Item[]> {
    return this.http
      .get<Schemas['PageResponseItemResponse']>(this.url('/api/items'), {
        params: this.lookupPage.set('activeOnly', true),
      })
      .pipe(map((raw) => toPage(raw).content as readonly Item[]));
  }

  /** Active contracts of one type with a counterparty, in the caller's organization (all for ADMIN). */
  contracts(counterpartyId: number, type: ContractType): Observable<readonly Contract[]> {
    return this.http
      .get<Schemas['PageResponseContractResponse']>(this.url('/api/contracts'), {
        params: this.lookupPage
          .set('counterpartyId', counterpartyId)
          .set('type', type)
          .set('activeOnly', true),
      })
      .pipe(map((raw) => toPage(raw).content as readonly Contract[]));
  }

  /** Active warehouses of the caller's organization (of every organization for ADMIN), by code. */
  warehouses(): Observable<readonly Warehouse[]> {
    return this.http
      .get<Schemas['PageResponseWarehouseResponse']>(this.url('/api/warehouses'), {
        params: this.lookupPage.set('activeOnly', true),
      })
      .pipe(map((raw) => toPage(raw).content as readonly Warehouse[]));
  }

  banks(): Observable<readonly Bank[]> {
    return this.http.get<readonly Bank[]>(this.url('/api/banks'));
  }

  countries(): Observable<readonly Country[]> {
    return this.http.get<readonly Country[]>(this.url('/api/countries'));
  }

  currencies(): Observable<readonly Currency[]> {
    return this.http.get<readonly Currency[]>(this.url('/api/currencies'));
  }

  bankAccounts(holderType: HolderType, holderId: number): Observable<readonly BankAccount[]> {
    return this.http.get<readonly BankAccount[]>(
      this.url(`/api/bank-accounts/holder/${holderType}/${holderId}`),
    );
  }
}
