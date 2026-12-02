import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { injectApiUrl } from '../../../core/api/api-url';
import { Page, PageRequest, Schemas } from '../../../core/api/models';
import { pageParams, toPage } from '../../../core/api/page';
import { UserRole } from '../../../core/auth/current-user';

const RESOURCE = '/api/admin/users';

export type UserSummary = Schemas['UserSummaryDto'] & {
  readonly id: number;
  readonly email: string;
  readonly role: UserRole;
};

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  list(request: PageRequest): Observable<Page<UserSummary>> {
    return this.http
      .get<Schemas['PageResponseUserSummaryDto']>(this.url(RESOURCE), {
        params: pageParams(request),
      })
      .pipe(map((raw) => toPage(raw) as Page<UserSummary>));
  }

  changeRole(id: number, role: UserRole): Observable<unknown> {
    return this.http.patch(this.url(`${RESOURCE}/${id}/role`), null, {
      params: new HttpParams().set('role', role),
    });
  }

  changeStatus(id: number, active: boolean): Observable<unknown> {
    return this.http.patch(this.url(`${RESOURCE}/${id}/status`), null, {
      params: new HttpParams().set('active', active),
    });
  }
}
