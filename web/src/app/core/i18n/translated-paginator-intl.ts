import { Injectable } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { translate } from './translate';

@Injectable()
export class TranslatedPaginatorIntl extends MatPaginatorIntl {
  override itemsPerPageLabel = translate('paginator.itemsPerPage');
  override nextPageLabel = translate('paginator.nextPage');
  override previousPageLabel = translate('paginator.previousPage');
  override firstPageLabel = translate('paginator.firstPage');
  override lastPageLabel = translate('paginator.lastPage');

  override getRangeLabel = (page: number, pageSize: number, length: number): string => {
    if (length === 0 || pageSize === 0) {
      return translate('paginator.emptyRange', { length });
    }
    const start = page * pageSize + 1;
    const end = Math.min((page + 1) * pageSize, length);
    return translate('paginator.range', { start, end, length });
  };
}
