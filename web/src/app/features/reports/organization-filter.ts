import { Component, inject, input, model } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { TranslatePipe } from '../../core/i18n/translate';

const ALL_ORGANIZATIONS = -1;

/** Organization picker for reports; `null` means every organization the caller may see, if allowed. */
@Component({
  selector: 'app-organization-filter',
  imports: [MatFormFieldModule, MatSelectModule, TranslatePipe],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ 'field.organization' | translate }}</mat-label>
      <mat-select [value]="organizationId() ?? all" (valueChange)="choose($event)">
        @if (allowAll()) {
          <mat-option [value]="all">{{ 'reports.allOrganizations' | translate }}</mat-option>
        }
        @for (organization of organizations(); track organization.id) {
          <mat-option [value]="organization.id">{{ organization.name }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      max-width: 260px;
    }
    mat-form-field {
      width: 100%;
    }
  `,
})
export class OrganizationFilter {
  readonly organizationId = model<number | null>(null);
  /** False for reports that cover one organization at a time. */
  readonly allowAll = input(true);

  /** mat-select cannot show `null` as selected, so "all" has its own value here. */
  protected readonly all = ALL_ORGANIZATIONS;

  protected choose(value: number): void {
    this.organizationId.set(value === ALL_ORGANIZATIONS ? null : value);
  }

  protected readonly organizations = toSignal(inject(ReferenceDataApi).organizations(), {
    initialValue: [],
  });
}
