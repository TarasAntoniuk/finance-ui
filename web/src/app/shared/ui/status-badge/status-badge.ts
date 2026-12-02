import { Component, computed, input } from '@angular/core';

const LABELS: Readonly<Record<string, string>> = {
  DRAFT: 'Draft',
  POSTED: 'Posted',
  CANCELLED: 'Cancelled',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  CLOSED: 'Closed',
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
    .badge--draft {
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
    }
    .badge--posted,
    .badge--active {
      background: #d1fae5;
      color: #065f46;
    }
    .badge--cancelled,
    .badge--inactive,
    .badge--closed {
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
