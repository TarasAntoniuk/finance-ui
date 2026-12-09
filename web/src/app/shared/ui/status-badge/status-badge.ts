import { Component, computed, input } from '@angular/core';
import { translate } from '../../../core/i18n/translate';

const LABELS: Readonly<Record<string, string>> = {
  DRAFT: translate('status.DRAFT'),
  POSTED: translate('status.POSTED'),
  CANCELLED: translate('status.CANCELLED'),
  ACTIVE: translate('status.ACTIVE'),
  INACTIVE: translate('status.INACTIVE'),
  CLOSED: translate('status.CLOSED'),
  CONFIRMED: translate('status.CONFIRMED'),
  RECEIVED: translate('status.RECEIVED'),
  OPEN: translate('status.OPEN'),
  UNPAID: translate('status.UNPAID'),
  OVERDUE: translate('status.OVERDUE'),
  PREPAID: translate('status.PREPAID'),
  PREPAYMENT: translate('status.PREPAYMENT'),
  SETTLED: translate('status.SETTLED'),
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
    .badge--received,
    .badge--active,
    .badge--settled {
      background: #d1fae5;
      color: #065f46;
    }
    .badge--prepaid,
    .badge--prepayment,
    .badge--confirmed {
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
