import { Component, input } from '@angular/core';

@Component({
  selector: 'app-stat-tile',
  template: `
    <span class="tile__label">{{ label() }}</span>
    <span class="tile__value">{{ value() }}</span>
    @if (caption()) {
      <span class="tile__caption">{{ caption() }}</span>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 16px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 12px;
      background: var(--mat-sys-surface-container-lowest);
      min-width: 0;
    }
    .tile__label {
      font: var(--mat-sys-label-large);
      color: var(--mat-sys-on-surface-variant);
    }
    .tile__value {
      font: var(--mat-sys-title-large);
      overflow-wrap: anywhere;
    }
    @media (min-width: 600px) {
      .tile__value {
        font: var(--mat-sys-headline-small);
      }
    }
    .tile__caption {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class StatTile {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly caption = input('');
}
