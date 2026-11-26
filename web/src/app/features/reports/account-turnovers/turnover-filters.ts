import { Injectable, signal } from '@angular/core';
import { Period, PeriodType, periodContaining } from '../period';

const DEFAULT_TYPE = 'MONTH';

/** Keeps the turnover filters while the user drills into an account and comes back. */
@Injectable({ providedIn: 'root' })
export class TurnoverFilters {
  readonly periodType = signal<PeriodType>(DEFAULT_TYPE);
  readonly period = signal<Period>(periodContaining(DEFAULT_TYPE, new Date()));
  readonly organizationId = signal<number | null>(null);
}
