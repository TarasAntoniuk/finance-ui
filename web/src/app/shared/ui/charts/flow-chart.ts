import { Component, computed, input, signal } from '@angular/core';
import { formatCompact, formatCurrencyWhole } from '../../format/money';
import { niceMax, percentOf } from './nice-scale';
import { TranslatePipe } from '../../../core/i18n/translate';

export interface FlowPoint {
  readonly label: string;
  readonly received: number;
  readonly paid: number;
}

const GRID_FRACTIONS = [1, 0.5, 0];

/** Grouped bars of money in and money out per period, with a hover tooltip per period. */
@Component({
  selector: 'app-flow-chart',
  imports: [TranslatePipe],
  templateUrl: './flow-chart.html',
  styleUrl: './flow-chart.scss',
})
export class FlowChart {
  readonly points = input.required<readonly FlowPoint[]>();
  readonly currency = input.required<string>();

  protected readonly active = signal<number | null>(null);
  protected readonly showTable = signal(false);
  protected readonly top = computed(() =>
    niceMax(Math.max(0, ...this.points().flatMap((point) => [point.received, point.paid]))),
  );
  protected readonly gridLines = computed(() =>
    GRID_FRACTIONS.map((fraction) => ({
      bottom: fraction * 100,
      label: formatCompact(this.top() * fraction),
    })),
  );
  protected readonly bars = computed(() =>
    this.points().map((point) => ({
      ...point,
      receivedHeight: percentOf(point.received, this.top()),
      paidHeight: percentOf(point.paid, this.top()),
    })),
  );
  protected readonly tooltip = computed(() => {
    const index = this.active();
    return index === null ? null : { index, point: this.points()[index] };
  });

  protected money(amount: number): string {
    return formatCurrencyWhole(amount, this.currency());
  }

  protected tooltipLeft(index: number): number {
    return ((index + 0.5) / this.points().length) * 100;
  }
}
