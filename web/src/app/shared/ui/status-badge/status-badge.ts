import { Component, computed, input } from '@angular/core';

const LABELS: Readonly<Record<string, string>> = {
  DRAFT: 'Draft',
  POSTED: 'Posted',
  CANCELLED: 'Cancelled',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  CLOSED: 'Closed',
  OPEN: 'Open',
  UNPAID: 'Unpaid',
  OVERDUE: 'Overdue',
  PREPAID: 'Prepaid',
  PREPAYMENT: 'Prepayment',
  SETTLED: 'Settled',
};

@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [class]="'badge badge--' + tone()">{{ label() }}</span>`,
  styles: `
    .badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      font: var(--mat-sys-label-medium);
      white-space: nowrap;
    }
    .badge--draft,
    .badge--open,
    .badge--unpaid {
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
    }
    .badge--posted,
    .badge--active,
    .badge--settled {
      background: #d1fae5;
      color: #065f46;
    }
    .badge--prepaid,
    .badge--prepayment {
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
    }
    .badge--cancelled,
    .badge--inactive,
    .badge--closed,
    .badge--overdue {
      background: var(--mat-sys-error-container);
      color: var(--mat-sys-on-error-container);
    }
  `,
})
export class StatusBadge {
  readonly status = input.required<string>();

  protected readonly label = computed(() => LABELS[this.status()] ?? this.status());
  protected readonly tone = computed(() => this.status().toLowerCase());
}
