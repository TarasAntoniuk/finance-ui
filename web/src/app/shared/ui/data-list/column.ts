/** Where a column appears on the phone card; `detail` columns show on wide screens only. */
export type ColumnRole = 'title' | 'subtitle' | 'trailing' | 'status' | 'detail';

export interface Column<T> {
  readonly key: string;
  readonly header: string;
  readonly value: (row: T) => string;
  readonly align?: 'start' | 'end';
  readonly nowrap?: boolean;
  readonly role?: ColumnRole;
}
