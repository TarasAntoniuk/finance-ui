import { Component, computed, model } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '../../core/i18n/translate';
import { formatDate } from '../../shared/format/date-time';
import { PERIOD_TYPES, Period, PeriodType, periodContaining, shiftPeriod } from './period';

const DEFAULT_TYPE: Exclude<PeriodType, 'CUSTOM'> = 'MONTH';

/**
 * Month, quarter, year or custom range, with arrows to step between periods. Other filters go
 * inside the element and share the row with the period.
 */
@Component({
  selector: 'app-period-picker',
  imports: [
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
  ],
  template: `
    <mat-chip-listbox
      class="period-types"
      [attr.aria-label]="'reports.period' | translate"
      [value]="periodType()"
      (change)="choosePeriodType($event.value)"
    >
      @for (type of periodTypes; track type.value) {
        <mat-chip-option [value]="type.value" [selected]="periodType() === type.value">
          {{ type.label }}
        </mat-chip-option>
      }
    </mat-chip-listbox>

    <div class="toolbar-row">
      @if (periodType() === 'CUSTOM') {
        <div class="toolbar-row custom-range">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ 'reports.from' | translate }}</mat-label>
            <input
              matInput
              type="date"
              [value]="period().start"
              (change)="setCustomBound('start', $any($event.target).value)"
            />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ 'reports.to' | translate }}</mat-label>
            <input
              matInput
              type="date"
              [value]="period().end"
              (change)="setCustomBound('end', $any($event.target).value)"
            />
          </mat-form-field>
        </div>
      } @else {
        <div class="period-nav">
          <button
            mat-icon-button
            [attr.aria-label]="'reports.previousPeriod' | translate"
            (click)="move(-1)"
          >
            <mat-icon>chevron_left</mat-icon>
          </button>
          <span>{{ periodLabel() }}</span>
          <button
            mat-icon-button
            [attr.aria-label]="'reports.nextPeriod' | translate"
            (click)="move(1)"
          >
            <mat-icon>chevron_right</mat-icon>
          </button>
        </div>
      }
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .period-nav {
      display: flex;
      align-items: center;
      gap: 4px;
      font: var(--mat-sys-title-medium);
    }
    .period-types {
      display: block;
      margin-bottom: 8px;
    }
    .custom-range mat-form-field {
      max-width: 180px;
    }
  `,
})
export class PeriodPicker {
  readonly periodType = model<PeriodType>(DEFAULT_TYPE);
  readonly period = model<Period>(periodContaining(DEFAULT_TYPE, new Date()));

  protected readonly periodTypes = PERIOD_TYPES;
  protected readonly periodLabel = computed(
    () => `${formatDate(this.period().start)} – ${formatDate(this.period().end)}`,
  );

  protected choosePeriodType(type: PeriodType | undefined): void {
    const chosen = type ?? DEFAULT_TYPE;
    this.periodType.set(chosen);
    if (chosen !== 'CUSTOM') {
      this.period.set(periodContaining(chosen, new Date()));
    }
  }

  protected move(direction: -1 | 1): void {
    const type = this.periodType();
    if (type !== 'CUSTOM') {
      this.period.set(shiftPeriod(type, this.period().start, direction));
    }
  }

  protected setCustomBound(bound: keyof Period, value: string): void {
    if (value) {
      this.period.update((period) => ({ ...period, [bound]: value }));
    }
  }
}
