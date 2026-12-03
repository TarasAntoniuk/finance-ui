import { DocumentStatus } from '../../../core/api/models';
import { translate } from '../../../core/i18n/translate';

export const ALL_STATUSES = 'ALL';

export type StatusFilter = DocumentStatus | typeof ALL_STATUSES;

/** Chip options for filtering documents by status. */
export const STATUS_FILTERS: readonly { label: string; value: StatusFilter }[] = [
  { label: translate('status.ALL'), value: ALL_STATUSES },
  { label: translate('status.DRAFT'), value: 'DRAFT' },
  { label: translate('status.POSTED'), value: 'POSTED' },
  { label: translate('status.CANCELLED'), value: 'CANCELLED' },
];

export function statusOrUndefined(filter: StatusFilter): DocumentStatus | undefined {
  return filter === ALL_STATUSES ? undefined : filter;
}
