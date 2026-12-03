import { Component, computed, input } from '@angular/core';
import { formatCurrencyWhole } from '../../format/money';
import { percentOf } from './nice-scale';
import { translate } from '../../../core/i18n/translate';

export interface BarListItem {
  readonly label: string;
  readonly amount: number;
}

/** Ranked amounts as labelled horizontal bars in one series colour. */
@Component({
  selector: 'app-bar-list',
  template: `
    @for (item of rows(); track item.label) {
      <div class="row">
        <div class="row__text">
          <span class="row__label">{{ item.label }}</span>
          <span class="row__value">{{ item.value }}</span>
        </div>
        <div class="row__track">
          <span
            class="row__bar"
            [class]="'row__bar row__bar--' + tone()"
            [style.width.%]="item.width"
          ></span>
        </div>
      </div>
    } @empty {
      <p class="empty">{{ emptyMessage() }}</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .row__text {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 6px;
      font: var(--mat-sys-body-medium);
    }
    .row__label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .row__value {
      font-weight: 500;
      white-space: nowrap;
    }
    .row__track {
      height: 8px;
      border-radius: 4px;
      background: var(--mat-sys-surface-container);
    }
    .row__bar {
      display: block;
      height: 100%;
      border-radius: 4px;
    }
    .row__bar--received {
      background: var(--series-received);
    }
    .row__bar--paid {
      background: var(--series-paid);
    }
    .empty {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class BarList {
  readonly items = input.required<readonly BarListItem[]>();
  readonly currency = input.required<string>();
  readonly tone = input<'received' | 'paid'>('received');
  readonly emptyMessage = input(translate('charts.nothingThisMonth'));

  protected readonly rows = computed(() => {
    const max = Math.max(0, ...this.items().map((item) => item.amount));
    return this.items().map((item) => ({
      label: item.label,
      value: formatCurrencyWhole(item.amount, this.currency()),
      width: percentOf(item.amount, max),
    }));
  });
}
