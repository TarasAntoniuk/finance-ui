import { translate } from '../../core/i18n/translate';

export type PeriodType = 'MONTH' | 'QUARTER' | 'YEAR' | 'CUSTOM';

/** Inclusive date range as backend LocalDate strings (`yyyy-MM-dd`). */
export interface Period {
  readonly start: string;
  readonly end: string;
}

export const PERIOD_TYPES: readonly { value: PeriodType; label: string }[] = [
  { value: 'MONTH', label: translate('reports.periods.MONTH') },
  { value: 'QUARTER', label: translate('reports.periods.QUARTER') },
  { value: 'YEAR', label: translate('reports.periods.YEAR') },
  { value: 'CUSTOM', label: translate('reports.periods.CUSTOM') },
];

const MONTHS_PER_QUARTER = 3;
const MONTHS_PER_YEAR = 12;
const PAD_LENGTH = 2;

/** The calendar month, quarter or year containing `reference`. */
export function periodContaining(type: Exclude<PeriodType, 'CUSTOM'>, reference: Date): Period {
  const year = reference.getFullYear();
  const month = reference.getMonth();
  const length = monthsIn(type);
  const firstMonth = type === 'YEAR' ? 0 : month - (month % length);
  return {
    start: isoDate(new Date(year, firstMonth, 1)),
    end: isoDate(new Date(year, firstMonth + length, 0)),
  };
}

/** The period of the same type before (-1) or after (+1) the one starting at `start`. */
export function shiftPeriod(
  type: Exclude<PeriodType, 'CUSTOM'>,
  start: string,
  direction: -1 | 1,
): Period {
  const [year, month] = start.split('-').map(Number);
  return periodContaining(type, new Date(year, month - 1 + direction * monthsIn(type), 1));
}

export function isoDate(date: Date): string {
  const pad = (part: number) => String(part).padStart(PAD_LENGTH, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayIso(now = new Date()): string {
  return isoDate(now);
}

function monthsIn(type: Exclude<PeriodType, 'CUSTOM'>): number {
  if (type === 'MONTH') {
    return 1;
  }
  return type === 'QUARTER' ? MONTHS_PER_QUARTER : MONTHS_PER_YEAR;
}
