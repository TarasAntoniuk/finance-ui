import { Component, input } from '@angular/core';

export interface DetailRow {
  readonly label: string;
  readonly value: string;
}

/** A row for a value that may be absent; returns null so callers can filter it out. */
export function optionalRow<T>(
  label: string,
  value: T | null | undefined,
  format: (value: T) => string = String,
): DetailRow | null {
  return value === null || value === undefined || value === ''
    ? null
    : { label, value: format(value) };
}

@Component({
  selector: 'app-details-list',
  template: `
    <dl class="details">
      @for (row of rows(); track row.label) {
        <dt>{{ row.label }}</dt>
        <dd>{{ row.value }}</dd>
      }
    </dl>
  `,
  styles: `
    .details {
      display: grid;
      grid-template-columns: minmax(120px, max-content) 1fr;
      gap: 8px 16px;
      margin: 0;
    }
    dt {
      color: var(--mat-sys-on-surface-variant);
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class DetailsList {
  readonly rows = input.required<readonly DetailRow[]>();
}
