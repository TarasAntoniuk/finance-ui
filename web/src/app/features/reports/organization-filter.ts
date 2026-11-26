import { Component, inject, model } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { ReferenceDataApi } from '../reference-data/reference-data.api';

/** Organization picker for reports; `null` means every organization the caller may see. */
@Component({
  selector: 'app-organization-filter',
  imports: [MatFormFieldModule, MatSelectModule],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>Organization</mat-label>
      <mat-select [value]="organizationId()" (valueChange)="organizationId.set($event)">
        <mat-option [value]="null">All organizations</mat-option>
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

  protected readonly organizations = toSignal(inject(ReferenceDataApi).organizations(), {
    initialValue: [],
  });
}
