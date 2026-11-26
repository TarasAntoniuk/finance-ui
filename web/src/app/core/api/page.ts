import { HttpParams } from '@angular/common/http';
import { Page, PageMetadata, PageRequest } from './models';

interface RawPage<T> {
  readonly content?: readonly T[];
  readonly metadata?: Partial<PageMetadata>;
}

export function toPage<T>(raw: RawPage<T>): Page<T> {
  const content = raw.content ?? [];
  return {
    content,
    metadata: {
      currentPage: raw.metadata?.currentPage ?? 0,
      totalPages: raw.metadata?.totalPages ?? 1,
      pageSize: raw.metadata?.pageSize ?? content.length,
      totalElements: raw.metadata?.totalElements ?? content.length,
    },
  };
}

export function pageParams({ page, size }: PageRequest): HttpParams {
  return new HttpParams().set('page', page).set('size', size);
}
