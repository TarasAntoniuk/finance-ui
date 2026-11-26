import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { Counterparty } from '../../../core/api/models';
import { ActionRunner } from '../../../core/errors/action-runner';
import { optionalText, requiredValue } from '../../../shared/forms/form-values';
import { ReferenceDataApi } from '../reference-data.api';
import { CounterpartiesApi, CounterpartyRequest, CounterpartyType } from './counterparties.api';
import { COUNTERPARTY_TYPE_OPTIONS } from './counterparty-types';

export interface CounterpartyFormData {
  readonly counterparty?: Counterparty;
}

const NAME_MAX_LENGTH = 255;
const CODE_MAX_LENGTH = 50;
const TAX_NUMBER_MAX_LENGTH = 20;
const PHONE_MAX_LENGTH = 20;
const ADDRESS_MAX_LENGTH = 500;
const NOTES_MAX_LENGTH = 1000;

@Component({
  selector: 'app-counterparty-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './counterparty-form-dialog.html',
})
export class CounterpartyFormDialog {
  private readonly api = inject(CounterpartiesApi);
  private readonly actions = inject(ActionRunner);
  private readonly dialogRef =
    inject<MatDialogRef<CounterpartyFormDialog, Counterparty>>(MatDialogRef);
  private readonly existing = inject<CounterpartyFormData>(MAT_DIALOG_DATA).counterparty;

  protected readonly isEdit = this.existing !== undefined;
  protected readonly title = this.isEdit ? 'Edit counterparty' : 'New counterparty';
  protected readonly types = COUNTERPARTY_TYPE_OPTIONS;
  protected readonly countries = toSignal(inject(ReferenceDataApi).countries(), {
    initialValue: [],
  });
  protected readonly saving = signal(false);

  protected readonly form = inject(FormBuilder).group({
    name: [this.existing?.name ?? '', [Validators.required, Validators.maxLength(NAME_MAX_LENGTH)]],
    code: [this.existing?.code ?? '', [Validators.required, Validators.maxLength(CODE_MAX_LENGTH)]],
    type: [this.existing?.type ?? (null as CounterpartyType | null), Validators.required],
    taxNumber: [this.existing?.taxNumber ?? '', Validators.maxLength(TAX_NUMBER_MAX_LENGTH)],
    countryId: [this.existing?.country?.id ?? (null as number | null)],
    email: [this.existing?.email ?? '', Validators.email],
    phone: [this.existing?.phone ?? '', Validators.maxLength(PHONE_MAX_LENGTH)],
    address: [this.existing?.address ?? '', Validators.maxLength(ADDRESS_MAX_LENGTH)],
    notes: [this.existing?.notes ?? '', Validators.maxLength(NOTES_MAX_LENGTH)],
    isActive: [this.existing?.isActive ?? true],
  });

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      const request = this.toRequest();
      const saved = await firstValueFrom(
        this.existing ? this.api.update(this.existing.id, request) : this.api.create(request),
      );
      this.dialogRef.close(saved);
    } catch (error) {
      this.actions.report(error);
    } finally {
      this.saving.set(false);
    }
  }

  private toRequest(): CounterpartyRequest {
    const value = this.form.getRawValue();
    return {
      name: requiredValue(value.name).trim(),
      code: requiredValue(value.code).trim(),
      type: requiredValue(value.type),
      taxNumber: optionalText(value.taxNumber),
      countryId: value.countryId ?? undefined,
      email: optionalText(value.email),
      phone: optionalText(value.phone),
      address: optionalText(value.address),
      notes: optionalText(value.notes),
      isActive: value.isActive ?? true,
    };
  }
}
