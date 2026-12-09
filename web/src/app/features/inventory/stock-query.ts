import { inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { DEFAULT_GROUP_BY } from './stock-columns';
import { StockQuery } from './stock.api';

/** Starts with the user's own organization, all of its stock, by warehouse and item. */
export function initialStockQuery(): StockQuery {
  return {
    organizationId: inject(AuthService).currentUser()?.organizationId ?? null,
    warehouseId: null,
    itemId: null,
    lotId: null,
    supplierId: null,
    groupBy: DEFAULT_GROUP_BY,
  };
}

/** Administrators must name the organization; everyone else always gets their own. */
export function canAsk(query: StockQuery, isAdmin: boolean): boolean {
  return !isAdmin || query.organizationId !== null;
}
