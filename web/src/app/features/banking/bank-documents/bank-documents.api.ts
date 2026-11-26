import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { injectApiUrl } from '../../../core/api/api-url';
import { DocumentStatus, Page, PageRequest } from '../../../core/api/models';
import { pageParams, toPage } from '../../../core/api/page';
import { BankDocument, BankDocumentKind, BankDocumentRequest } from './bank-document';

type Dto = Record<string, unknown>;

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
  const { [kind.typeField]: type, [kind.numberField]: documentNumber, ...common } = dto;
  return { ...common, type, documentNumber } as BankDocument;
}

export function toDto(kind: BankDocumentKind, document: BankDocumentRequest): Dto {
  const { type, documentNumber, ...common } = document;
  return { ...common, [kind.typeField]: type, [kind.numberField]: documentNumber };
}
