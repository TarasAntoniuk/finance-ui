import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Observable, firstValueFrom, of, startWith, switchMap } from 'rxjs';
import { BankAccount, HolderType } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { errorMessage } from '../../../core/errors/error-message';
import { Notifier } from '../../../core/errors/notifier';
import { nowForDateTimeInput } from '../../../shared/format/date-time';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { BankPayment, BankPaymentRequest, PAYMENT_TYPE_OPTIONS, PaymentType } from './bank-payment';
import { BankPaymentsApi } from './bank-payments.api';

export interface BankPaymentFormData {
  readonly payment?: BankPayment;
}

const MIN_AMOUNT = 0.01;
const SECONDS_SUFFIX = ':00';
const DATE_TIME_INPUT_LENGTH = 16;

@Component({
  selector: 'app-bank-payment-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatExpansionModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './bank-payment-form-dialog.html',
  styleUrl: './bank-payment-form-dialog.scss',
})
export class BankPaymentFormDialog {
  private readonly api = inject(BankPaymentsApi);
  private readonly referenceData = inject(ReferenceDataApi);
  private readonly notifier = inject(Notifier);
  private readonly dialogRef =
    inject<MatDialogRef<BankPaymentFormDialog, BankPayment>>(MatDialogRef);
  private readonly existing = inject<BankPaymentFormData>(MAT_DIALOG_DATA).payment;
  private readonly defaultOrganizationId =
    inject(AuthService).currentUser()?.organizationId ?? null;

  protected readonly isEdit = this.existing !== undefined;
  protected readonly paymentTypes = PAYMENT_TYPE_OPTIONS;
  protected readonly saving = signal(false);

  protected readonly form = inject(FormBuilder).group({
    transactionDateTime: [this.initialDateTime(), Validators.required],
    paymentType: [this.existing?.paymentType ?? (null as PaymentType | null), Validators.required],
    organizationId: [
      this.existing?.organization?.id ?? this.defaultOrganizationId,
      Validators.required,
    ],
    accountId: [this.existing?.account?.id ?? (null as number | null), Validators.required],
    counterpartyId: [
      this.existing?.counterparty?.id ?? (null as number | null),
      Validators.required,
    ],
    counterpartyBankAccountId: [
      this.existing?.counterpartyBankAccount?.id ?? (null as number | null),
    ],
    currencyId: [this.existing?.currency?.id ?? (null as number | null), Validators.required],
    amount: [
      this.existing?.amount ?? (null as number | null),
      [Validators.required, Validators.min(MIN_AMOUNT)],
    ],
    bankCommission: [this.existing?.bankCommission ?? (null as number | null), Validators.min(0)],
    paymentPurpose: [this.existing?.paymentPurpose ?? ''],
    description: [this.existing?.description ?? ''],
    paymentReference: [this.existing?.paymentReference ?? ''],
    outgoingDocumentNumber: [this.existing?.outgoingDocumentNumber ?? ''],
    valueDate: [this.existing?.valueDate ?? ''],
    externalTransactionId: [this.existing?.externalTransactionId ?? ''],
    bankReference: [this.existing?.bankReference ?? ''],
  });

  protected readonly organizations = toSignal(this.referenceData.organizations(), {
    initialValue: [],
  });
  protected readonly counterparties = toSignal(this.referenceData.counterparties(), {
    initialValue: [],
  });
  protected readonly currencies = toSignal(this.referenceData.currencies(), { initialValue: [] });
  protected readonly accounts = this.accountsFor(
    'ORGANIZATION',
    this.form.controls.organizationId.valueChanges,
    this.form.controls.organizationId.value,
  );
  protected readonly counterpartyAccounts = this.accountsFor(
    'COUNTERPARTY',
    this.form.controls.counterpartyId.valueChanges,
    this.form.controls.counterpartyId.value,
  );
  protected readonly title = computed(() => (this.isEdit ? 'Edit payment' : 'New payment'));

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.form.controls.organizationId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.form.controls.accountId.reset());
    this.form.controls.counterpartyId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.form.controls.counterpartyBankAccountId.reset());
    this.form.controls.accountId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe((accountId) => this.useAccountCurrency(accountId));
  }

  protected accountLabel(account: BankAccount): string {
    const name = account.accountName ? ` · ${account.accountName}` : '';
    return `${account.accountNumber}${name}`;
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
      const message = errorMessage(error);
      if (message) {
        this.notifier.error(message);
      }
    } finally {
      this.saving.set(false);
    }
  }

  private accountsFor(
    holderType: HolderType,
    holderIds: Observable<number | null>,
    initialHolderId: number | null,
  ) {
    return toSignal(
      holderIds.pipe(
        startWith(initialHolderId),
        switchMap((holderId) =>
          holderId ? this.referenceData.bankAccounts(holderType, holderId) : of([]),
        ),
      ),
      { initialValue: [] as readonly BankAccount[] },
    );
  }

  private useAccountCurrency(accountId: number | null): void {
    const currencyId = this.accounts().find((account) => account.id === accountId)?.currency?.id;
    if (currencyId) {
      this.form.controls.currencyId.setValue(currencyId);
    }
  }

  private initialDateTime(): string {
    const existing = this.existing?.transactionDateTime;
    return existing ? existing.slice(0, DATE_TIME_INPUT_LENGTH) : nowForDateTimeInput();
  }

  private toRequest(): BankPaymentRequest {
    const value = this.form.getRawValue();
    return {
      transactionDateTime: `${value.transactionDateTime}${SECONDS_SUFFIX}`,
      paymentType: required(value.paymentType),
      organizationId: required(value.organizationId),
      accountId: required(value.accountId),
      counterpartyId: required(value.counterpartyId),
      counterpartyBankAccountId: value.counterpartyBankAccountId ?? undefined,
      currencyId: required(value.currencyId),
      amount: required(value.amount),
      bankCommission: value.bankCommission ?? undefined,
      paymentPurpose: optionalText(value.paymentPurpose),
      description: optionalText(value.description),
      paymentReference: optionalText(value.paymentReference),
      outgoingDocumentNumber: optionalText(value.outgoingDocumentNumber),
      valueDate: optionalText(value.valueDate),
      externalTransactionId: optionalText(value.externalTransactionId),
      bankReference: optionalText(value.bankReference),
    };
  }
}

function required<T>(value: T | null): T {
  if (value === null) {
    throw new Error('A required field passed validation without a value');
  }
  return value;
}

function optionalText(value: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}
