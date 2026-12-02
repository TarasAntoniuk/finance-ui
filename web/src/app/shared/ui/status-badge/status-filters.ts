import { DocumentStatus } from '../../../core/api/models';

export const ALL_STATUSES = 'ALL';

export type StatusFilter = DocumentStatus | typeof ALL_STATUSES;

/** Chip options for filtering documents by status. */
export const STATUS_FILTERS: readonly { label: string; value: StatusFilter }[] = [
  { label: 'All', value: ALL_STATUSES },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Posted', value: 'POSTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

export function statusOrUndefined(filter: StatusFilter): DocumentStatus | undefined {
  return filter === ALL_STATUSES ? undefined : filter;
}
