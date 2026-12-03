import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { injectApiUrl } from '../../../core/api/api-url';
import { DocumentStatus, Page, PageRequest } from '../../../core/api/models';
import { pageParams, toPage } from '../../../core/api/page';
import {
  BankDocument,
  BankDocumentKind,
  BankDocumentRequest,
  DocumentAllocation,
} from './bank-document';

type Dto = Record<string, unknown>;

const RANGE_PAGE_SIZE = 500;

interface RawPage {
  readonly content?: readonly Dto[];
}

@Injectable({ providedIn: 'root' })
export class BankDocumentsApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  list(
    kind: BankDocumentKind,
    request: PageRequest,
    status?: DocumentStatus,
  ): Observable<Page<BankDocument>> {
    const path = status ? `${kind.resource}/status/${status}` : kind.resource;
    return this.http.get<RawPage>(this.url(path), { params: pageParams(request) }).pipe(
      map((raw) => toPage(raw)),
      map((page) => ({ ...page, content: page.content.map((dto) => fromDto(kind, dto)) })),
    );
  }

  /** Every document dated within the range, read page by page. */
  byDateRange(kind: BankDocumentKind, start: string, end: string): Observable<BankDocument[]> {
    const fetchPage = (page: number) =>
      this.http
        .get<RawPage>(this.url(`${kind.resource}/date-range`), {
          params: pageParams({ page, size: RANGE_PAGE_SIZE })
            .set('startDate', start)
            .set('endDate', end),
        })
        .pipe(map((raw) => ({ page, result: toPage(raw) })));
    return fetchPage(0).pipe(
      expand(({ page, result }) =>
        page + 1 < result.metadata.totalPages ? fetchPage(page + 1) : EMPTY,
      ),
      reduce(
        (all, { result }) => [...all, ...result.content.map((dto) => fromDto(kind, dto))],
        [] as BankDocument[],
      ),
    );
  }

  get(kind: BankDocumentKind, id: number): Observable<BankDocument> {
    return this.http
      .get<Dto>(this.url(`${kind.resource}/${id}`))
      .pipe(map((dto) => fromDto(kind, dto)));
  }

  create(kind: BankDocumentKind, document: BankDocumentRequest): Observable<BankDocument> {
    return this.http
      .post<Dto>(this.url(kind.resource), toDto(kind, document))
      .pipe(map((dto) => fromDto(kind, dto)));
  }

  update(
    kind: BankDocumentKind,
    id: number,
    document: BankDocumentRequest,
  ): Observable<BankDocument> {
    return this.http
      .put<Dto>(this.url(`${kind.resource}/${id}`), toDto(kind, document))
      .pipe(map((dto) => fromDto(kind, dto)));
  }

  delete(kind: BankDocumentKind, id: number): Observable<void> {
    return this.http.delete<void>(this.url(`${kind.resource}/${id}`));
  }

  post(kind: BankDocumentKind, id: number): Observable<unknown> {
    return this.http.post(this.url(`${kind.resource}/${id}/post`), null);
  }

  unpost(kind: BankDocumentKind, id: number): Observable<unknown> {
    return this.http.post(this.url(`${kind.resource}/${id}/unpost`), null);
  }
}

export function fromDto(kind: BankDocumentKind, dto: Dto): BankDocument {
  const {
    [kind.typeField]: type,
    [kind.numberField]: documentNumber,
    allocations,
    ...common
  } = dto;
  return {
    ...common,
    type,
    documentNumber,
    allocations: (allocations as readonly Dto[] | undefined)?.map(
      (allocation): DocumentAllocation => ({
        invoiceId: allocation[kind.allocationField] as number,
        amount: allocation['amount'] as number,
      }),
    ),
  } as BankDocument;
}

export function toDto(kind: BankDocumentKind, document: BankDocumentRequest): Dto {
  const { type, documentNumber, allocations, ...common } = document;
  return {
    ...common,
    [kind.typeField]: type,
    [kind.numberField]: documentNumber,
    allocations: allocations?.map((allocation) => ({
      [kind.allocationField]: allocation.invoiceId,
      amount: allocation.amount,
    })),
  };
}
