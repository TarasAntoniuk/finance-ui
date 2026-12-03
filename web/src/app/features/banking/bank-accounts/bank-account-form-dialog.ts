import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { AccountStatus, BankAccount, HolderType } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { optionalText, requiredValue } from '../../../shared/forms/form-values';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { BankAccountRequest, BankAccountsApi } from './bank-accounts.api';
import { TranslatePipe, translate } from '../../../core/i18n/translate';

export interface BankAccountFormData {
  readonly account?: BankAccount;
}

const ACCOUNT_NUMBER_MAX_LENGTH = 34;
const ACCOUNT_NAME_MAX_LENGTH = 200;

export const HOLDER_TYPES: readonly { value: HolderType; label: string }[] = [
  { value: 'ORGANIZATION', label: translate('field.organization') },
  { value: 'COUNTERPARTY', label: translate('field.counterparty') },
];

export const ACCOUNT_STATUSES: readonly { value: AccountStatus; label: string }[] = [
  { value: 'ACTIVE', label: translate('status.ACTIVE') },
  { value: 'INACTIVE', label: translate('status.INACTIVE') },
  { value: 'CLOSED', label: translate('status.CLOSED') },
];

@Component({
  selector: 'app-bank-account-form-dialog',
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
  templateUrl: './bank-account-form-dialog.html',
})
export class BankAccountFormDialog {
  private readonly api = inject(BankAccountsApi);
  private readonly referenceData = inject(ReferenceDataApi);
  private readonly actions = inject(ActionRunner);
  private readonly dialogRef =
    inject<MatDialogRef<BankAccountFormDialog, BankAccount>>(MatDialogRef);
  private readonly existing = inject<BankAccountFormData>(MAT_DIALOG_DATA).account;
  private readonly defaultOrganizationId =
    inject(AuthService).currentUser()?.organizationId ?? null;

  protected readonly isEdit = this.existing !== undefined;
  protected readonly title = translate(
    this.isEdit ? 'banking.accounts.formEdit' : 'banking.accounts.formNew',
  );
  protected readonly accountNumberMaxLength = ACCOUNT_NUMBER_MAX_LENGTH;
  protected readonly accountNameMaxLength = ACCOUNT_NAME_MAX_LENGTH;
  protected readonly holderTypes = HOLDER_TYPES;
  protected readonly statuses = ACCOUNT_STATUSES;
  protected readonly saving = signal(false);

  protected readonly form = inject(FormBuilder).group({
    holderType: [this.existing?.holderType ?? ('ORGANIZATION' as HolderType), Validators.required],
    holderId: [this.existing?.holderId ?? this.defaultOrganizationId, Validators.required],
    accountNumber: [
      this.existing?.accountNumber ?? '',
      [Validators.required, Validators.maxLength(ACCOUNT_NUMBER_MAX_LENGTH)],
    ],
    accountName: [this.existing?.accountName ?? '', Validators.maxLength(ACCOUNT_NAME_MAX_LENGTH)],
    bankId: [this.existing?.bank?.id ?? (null as number | null), Validators.required],
    currencyId: [this.existing?.currency?.id ?? (null as number | null), Validators.required],
    status: [this.existing?.status ?? ('ACTIVE' as AccountStatus)],
    isDefault: [this.existing?.isDefault ?? false],
  });

  private readonly holderType = toSignal(this.form.controls.holderType.valueChanges, {
    initialValue: this.form.controls.holderType.value,
  });
  private readonly organizations = toSignal(this.referenceData.organizations(), {
    initialValue: [],
  });
  private readonly counterparties = toSignal(this.referenceData.counterparties(), {
    initialValue: [],
  });
  protected readonly holders = computed(() =>
    this.holderType() === 'ORGANIZATION' ? this.organizations() : this.counterparties(),
  );
  protected readonly banks = toSignal(this.referenceData.banks(), { initialValue: [] });
  protected readonly currencies = toSignal(this.referenceData.currencies(), { initialValue: [] });

  constructor() {
    this.form.controls.holderType.valueChanges
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.form.controls.holderId.reset());
  }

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

  private toRequest(): BankAccountRequest {
    const value = this.form.getRawValue();
    return {
      holderType: requiredValue(value.holderType),
      holderId: requiredValue(value.holderId),
      accountNumber: requiredValue(value.accountNumber).trim(),
      accountName: optionalText(value.accountName),
      bankId: requiredValue(value.bankId),
      currencyId: requiredValue(value.currencyId),
      status: value.status ?? undefined,
      isDefault: value.isDefault ?? false,
    };
  }
}
