import { Params } from '@angular/router';
import { translate } from '../../core/i18n/translate';
import { formatDate } from '../../shared/format/date-time';
import { formatQuantity } from '../../shared/format/item-codes';
import { formatMoney, formatUnitPrice } from '../../shared/format/money';
import { Column, ColumnRole } from '../../shared/ui/data-list/column';
import { Schemas } from '../../core/api/models';
import { Period } from '../reports/period';
import { StockDimension, StockQuery } from './stock.api';

export const STOCK_DIMENSIONS: readonly { value: StockDimension; label: string }[] = [
  { value: 'WAREHOUSE', label: translate('inventory.dimensions.WAREHOUSE') },
  { value: 'ITEM', label: translate('inventory.dimensions.ITEM') },
  { value: 'LOT', label: translate('inventory.dimensions.LOT') },
];

export const DEFAULT_GROUP_BY: readonly StockDimension[] = ['WAREHOUSE', 'ITEM'];

/**
 * The grouping after the user toggled one chip. A lot belongs to one item, so choosing a lot
 * brings the item along and dropping the item drops the lot. Nothing chosen keeps the previous
 * grouping: the server would read an empty list as "every dimension".
 */
export function nextGroupBy(
  previous: readonly StockDimension[],
  chosen: readonly StockDimension[],
): readonly StockDimension[] {
  if (chosen.length === 0) {
    return previous;
  }
  const lotWithoutItem = chosen.includes('LOT') && !chosen.includes('ITEM');
  const droppedItem = lotWithoutItem && previous.includes('LOT');
  const result = lotWithoutItem
    ? droppedItem
      ? chosen.filter((dimension) => dimension !== 'LOT')
      : [...chosen, 'ITEM' as const]
    : chosen;
  return result.length === 0
    ? previous
    : STOCK_DIMENSIONS.map(({ value }) => value).filter((value) => result.includes(value));
}

/** Any stock report row: each names the warehouse, item and lot it was grouped by. */
export interface StockLine {
  readonly warehouse?: Schemas['StockWarehouse'];
  readonly item?: Schemas['StockItem'];
  readonly lot?: Schemas['StockLot'];
}

/** Warehouse, item and lot columns for the dimensions the report keeps, in that order. */
export function dimensionColumns<T extends StockLine>(
  groupBy: readonly StockDimension[],
): Column<T>[] {
  const roles = dimensionRoles(groupBy);
  const columns: Record<StockDimension, Column<T>> = {
    WAREHOUSE: {
      key: 'warehouse',
      header: translate('inventory.warehouse'),
      value: (line) => named(line.warehouse),
      role: roles.WAREHOUSE,
    },
    ITEM: {
      key: 'item',
      header: translate('inventory.item'),
      value: (line) => named(line.item),
      role: roles.ITEM,
    },
    LOT: {
      key: 'lot',
      header: translate('inventory.lot'),
      value: (line) =>
        line.lot ? `${line.lot.label ?? '—'} · ${formatDate(line.lot.receivedAt)}` : '—',
      role: roles.LOT,
    },
  };
  return STOCK_DIMENSIONS.filter(({ value }) => groupBy.includes(value)).map(
    ({ value }) => columns[value],
  );
}

/**
 * On a phone card the item leads when there is one, then the lot or the warehouse below it.
 */
function dimensionRoles(groupBy: readonly StockDimension[]): Record<StockDimension, ColumnRole> {
  const title: StockDimension = groupBy.includes('ITEM') ? 'ITEM' : 'WAREHOUSE';
  const subtitle: StockDimension = groupBy.includes('LOT') ? 'LOT' : 'WAREHOUSE';
  const roleOf = (dimension: StockDimension): ColumnRole => {
    if (dimension === title) {
      return 'title';
    }
    return dimension === subtitle ? 'subtitle' : 'detail';
  };
  return { WAREHOUSE: roleOf('WAREHOUSE'), ITEM: roleOf('ITEM'), LOT: roleOf('LOT') };
}

function named(entry: { readonly code?: string; readonly name?: string } | undefined): string {
  return entry ? [entry.code, entry.name].filter(Boolean).join(' · ') : '—';
}

/**
 * Quantity and cost in one cell: `12 KGM · 340.00`. Quantities of different items do not add up,
 * so without the item only the cost is shown.
 */
export function stockAmount(
  line: StockLine,
  quantity: number | undefined,
  cost: number | undefined,
  withQuantity: boolean,
): string {
  return withQuantity
    ? `${formatQuantity(quantity, line.item?.unitCode)} · ${formatMoney(cost)}`
    : formatMoney(cost);
}

/** Cost of one unit; the server leaves it out where items are mixed or nothing is left. */
export function unitCostColumn<T>(value: (line: T) => number | undefined): Column<T> {
  return {
    key: 'unitCost',
    header: translate('inventory.unitCost'),
    value: (line) => formatUnitPrice(value(line)),
    align: 'end',
    nowrap: true,
    role: 'detail',
  };
}

/** `12 H87 · 3.5 KGM`: one total per unit, since pieces and kilograms do not add up. */
export function quantitiesByUnit<T extends { readonly unitCode?: string }>(
  totals: readonly T[],
  quantity: (total: T) => number | undefined,
): string {
  return totals.map((total) => formatQuantity(quantity(total), total.unitCode)).join(' · ');
}

export const MOVEMENTS_ROUTE = '/inventory/stock-movements';

/**
 * Query parameters of the movements page for one report line: its period and the filters of the
 * report, narrowed to the warehouse, item and lot the line stands for.
 */
export function movementsParams(line: StockLine, period: Period, query: StockQuery): Params {
  const params: Record<string, string | number | null> = {
    from: period.start,
    to: period.end,
    organization: query.organizationId,
    warehouse: line.warehouse?.id ?? query.warehouseId,
    item: line.item?.id ?? query.itemId,
    lot: line.lot?.id ?? query.lotId,
    supplier: query.supplierId,
  };
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== null && value !== undefined),
  );
}
