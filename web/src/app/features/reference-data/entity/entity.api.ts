import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { injectApiUrl } from '../../../core/api/api-url';
import { Page, PageRequest } from '../../../core/api/models';
import { pageParams, toPage } from '../../../core/api/page';
import { EntityConfig, ListFilterValues } from './entity-config';

type Entity = { readonly id: number };
type EntityRequest = Readonly<Record<string, unknown>>;

const NO_FILTERS: ListFilterValues = { search: '', activeOnly: false };

/** CRUD calls shared by every reference-data resource; the config supplies the path. */
@Injectable({ providedIn: 'root' })
export class EntityApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  page(
    config: EntityConfig,
    request: PageRequest,
    filters: ListFilterValues = NO_FILTERS,
  ): Observable<Page<Entity>> {
    return this.http
      .get<{ content?: Entity[] }>(this.url(config.resource), {
        params: withFilters(pageParams(request), filters),
      })
      .pipe(map((raw) => toPage(raw)));
  }

  all(config: EntityConfig): Observable<readonly Entity[]> {
    return this.http.get<readonly Entity[]>(this.url(config.resource));
  }

  byDate(config: EntityConfig, isoDate: string): Observable<readonly Entity[]> {
    if (!config.dateFilter) {
      throw new Error(`${config.title} has no date filter`);
    }
    return this.http.get<readonly Entity[]>(this.url(config.dateFilter.path(isoDate)));
  }

  create(config: EntityConfig, request: EntityRequest): Observable<Entity> {
    return this.http.post<Entity>(this.url(config.resource), request);
  }

  update(config: EntityConfig, id: number, request: EntityRequest): Observable<Entity> {
    return this.http.put<Entity>(this.url(`${config.resource}/${id}`), request);
  }

  delete(config: EntityConfig, id: number): Observable<void> {
    return this.http.delete<void>(this.url(`${config.resource}/${id}`));
  }

  setActive(config: EntityConfig, id: number, active: boolean): Observable<unknown> {
    const action = active ? 'activate' : 'deactivate';
    return this.http.patch(this.url(`${config.resource}/${id}/${action}`), null);
  }
}

function withFilters(params: HttpParams, { search, activeOnly }: ListFilterValues): HttpParams {
  const searched = search ? params.set('q', search) : params;
  return activeOnly ? searched.set('activeOnly', true) : searched;
}
