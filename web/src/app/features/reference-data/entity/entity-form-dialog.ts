import { Component, Injector, Signal, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom, of } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { ReferenceDataApi } from '../reference-data.api';
import { Entity, EntityConfig, FieldDef, SelectOption } from './entity-config';
import { buildEntityForm, fieldError, toEntityRequest } from './entity-form';
import { EntityApi } from './entity.api';
import { TranslatePipe, translate } from '../../../core/i18n/translate';

export interface EntityFormData {
  readonly config: EntityConfig;
  readonly entity?: Entity;
}

/** Create/edit form generated from the entity's field definitions. */
@Component({
  selector: 'app-entity-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  templateUrl: './entity-form-dialog.html',
})
export class EntityFormDialog {
  private readonly api = inject(EntityApi);
  private readonly actions = inject(ActionRunner);
  private readonly dialogRef = inject<MatDialogRef<EntityFormDialog, Entity>>(MatDialogRef);
  private readonly data = inject<EntityFormData>(MAT_DIALOG_DATA);
  private readonly config = this.data.config;
  private readonly existing = this.data.entity;

  protected readonly fields = this.config.fields;
  protected readonly isEdit = this.existing !== undefined;
  protected readonly title = translate(`${this.config.texts}.${this.isEdit ? 'edit' : 'create'}`);
  protected readonly saving = signal(false);
  protected readonly fieldError = fieldError;
  protected readonly form = buildEntityForm(
    this.fields,
    this.existing ? this.config.toFormValue(this.existing) : {},
  );
  protected readonly options = loadOptions(this.fields, inject(ReferenceDataApi), inject(Injector));

  constructor() {
    if (this.isEdit) {
      this.fields
        .filter((field) => field.fixedOnEdit)
        .forEach((field) => this.form.controls[field.key].disable());
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      const request = toEntityRequest(this.fields, this.form.getRawValue());
      const saved = await firstValueFrom(
        this.existing
          ? this.api.update(this.config, this.existing.id, request)
          : this.api.create(this.config, request),
      );
      this.dialogRef.close(saved);
    } catch (error) {
      this.actions.report(error);
    } finally {
      this.saving.set(false);
    }
  }
}

function loadOptions(
  fields: readonly FieldDef[],
  lookups: ReferenceDataApi,
  injector: Injector,
): Readonly<Record<string, Signal<readonly SelectOption[]>>> {
  return Object.fromEntries(
    fields.map((field) => [
      field.key,
      toSignal(field.options ? field.options(lookups) : of([]), { initialValue: [], injector }),
    ]),
  );
}
