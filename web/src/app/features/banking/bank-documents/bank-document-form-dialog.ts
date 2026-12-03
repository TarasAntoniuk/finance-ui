import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import {
  Observable,
  catchError,
  combineLatest,
  distinctUntilChanged,
  firstValueFrom,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { BankAccount, HolderType } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { errorMessage } from '../../../core/errors/error-message';
import { Notifier } from '../../../core/errors/notifier';
import { nowForDateTimeInput } from '../../../shared/format/date-time';
import { optionalText, requiredValue } from '../../../shared/forms/form-values';
import { OpenItem } from '../../settlements/settlement';
import { SettlementsApi } from '../../settlements/settlements.api';
import { accountLabel } from '../../reference-data/account-label';
import { contractChoices, contractRef } from '../../reference-data/contract-choices';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import {
  BankDocument,
  BankDocumentKind,
  BankDocumentRequest,
  contractTypeFor,
  needsContract,
  settlesInvoices,
  typeOptions,
} from './bank-document';
import { BankDocumentsApi } from './bank-documents.api';
import {
  AllocationForm,
  allocatedTotal,
  allocationForm,
  allocationsWithinAmount,
  toAllocationRequest,
} from './payment-allocation-form';
import { PaymentAllocations } from './payment-allocations';
import { TranslatePipe, translate } from '../../../core/i18n/translate';

export interface BankDocumentFormData {
  readonly kind: BankDocumentKind;
  readonly document?: BankDocument;
}

const MIN_AMOUNT = 0.01;
const SECONDS_SUFFIX = ':00';
const DATE_TIME_INPUT_LENGTH = 16;

@Component({
  selector: 'app-bank-document-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatExpansionModule,
    MatProgressSpinnerModule,
    PaymentAllocations,
    TranslatePipe,
  ],
  templateUrl: './bank-document-form-dialog.html',
})
export class BankDocumentFormDialog {
  private readonly api = inject(BankDocumentsApi);
  private readonly referenceData = inject(ReferenceDataApi);
  private readonly settlements = inject(SettlementsApi);
  private readonly isAdmin = inject(AuthService).isAdmin;
  private readonly notifier = inject(Notifier);
  private readonly dialogRef =
    inject<MatDialogRef<BankDocumentFormDialog, BankDocument>>(MatDialogRef);
  private readonly data = inject<BankDocumentFormData>(MAT_DIALOG_DATA);
  private readonly existing = this.data.document;
  private readonly defaultOrganizationId =
    inject(AuthService).currentUser()?.organizationId ?? null;

  protected readonly kind = this.data.kind;
  protected readonly isEdit = this.existing !== undefined;
  protected readonly title = translate(`${this.kind.texts}.${this.isEdit ? 'edit' : 'create'}`);
  protected readonly types = typeOptions(this.kind);
  protected readonly accountLabel = accountLabel;
  protected readonly saving = signal(false);

  protected readonly form = inject(FormBuilder).group(
    {
      transactionDateTime: [this.initialDateTime(), Validators.required],
      type: [this.existing?.type ?? (null as string | null), Validators.required],
      organizationId: [
        this.existing?.organization?.id ?? this.defaultOrganizationId,
        Validators.required,
      ],
      accountId: [this.existing?.account?.id ?? (null as number | null), Validators.required],
      counterpartyId: [
        this.existing?.counterparty?.id ?? (null as number | null),
        Validators.required,
      ],
      contractId: [this.existing?.contractId ?? (null as number | null)],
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
      documentNumber: [this.existing?.documentNumber ?? ''],
      valueDate: [this.existing?.valueDate ?? ''],
      externalTransactionId: [this.existing?.externalTransactionId ?? ''],
      bankReference: [this.existing?.bankReference ?? ''],
      allocations: new FormArray<AllocationForm>(
        (this.existing?.allocations ?? []).map((allocation) =>
          allocationForm(allocation.invoiceId, allocation.amount),
        ),
      ),
    },
    { validators: allocationsWithinAmount() },
  );

  protected readonly formValue = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );
  protected readonly needsContract = computed(() =>
    needsContract(this.kind, this.formValue().type),
  );
  protected readonly settles = computed(() => settlesInvoices(this.kind, this.formValue().type));
  protected readonly allocated = computed(() => allocatedTotal(this.formValue().allocations));
  protected readonly allocationsExceeded = computed(() => {
    this.formValue();
    return this.form.hasError('allocationsExceedAmount');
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

  /** Unpaid invoices of the chosen counterparty, loaded only for payments that settle them. */
  protected readonly openInvoices = toSignal(
    combineLatest([
      this.form.controls.counterpartyId.valueChanges.pipe(
        startWith(this.form.controls.counterpartyId.value),
      ),
      this.form.controls.type.valueChanges.pipe(startWith(this.form.controls.type.value)),
      this.form.controls.organizationId.valueChanges.pipe(
        startWith(this.form.controls.organizationId.value),
      ),
      this.form.controls.contractId.valueChanges.pipe(
        startWith(this.form.controls.contractId.value),
      ),
    ]).pipe(
      switchMap(([counterpartyId, type, organizationId, contractId]) =>
        counterpartyId && contractId && settlesInvoices(this.kind, type)
          ? this.unpaidInvoices(counterpartyId, organizationId, contractId)
          : of([] as readonly OpenItem[]),
      ),
    ),
    { initialValue: [] as readonly OpenItem[] },
  );
  protected readonly currencyCode = computed(
    () =>
      this.currencies().find((currency) => currency.id === this.formValue().currencyId)?.code ?? '',
  );
  protected readonly contracts = contractChoices(
    computed(() => contractTypeFor(this.kind, this.formValue().type)),
    this.form.controls.contractId,
    computed(() => (this.needsContract() ? this.formValue().counterpartyId : null)),
    computed(() => ({
      organizationId: this.isAdmin() ? this.formValue().organizationId : null,
      currencyCode: this.currencyCode(),
    })),
    signal(
      contractRef(
        this.existing?.contractId,
        this.existing?.contractNumber,
        this.existing?.counterparty?.id,
      ),
    ),
  );
  protected readonly noContractHint = computed(() => {
    const type = contractTypeFor(this.kind, this.formValue().type);
    return type ? translate(`banking.documents.noContract.${type}`) : '';
  });
  protected readonly lacksContract = computed(
    () =>
      this.needsContract() &&
      this.formValue().counterpartyId !== null &&
      this.contracts().length === 0,
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.form.controls.counterpartyId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.form.controls.contractId.reset());
    this.form.controls.contractId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.form.controls.allocations.clear());
    this.form.controls.type.valueChanges
      .pipe(startWith(this.form.controls.type.value), takeUntilDestroyed(destroyRef))
      .subscribe((type) => this.requireContractFor(type));
    this.form.controls.type.valueChanges
      .pipe(
        map((type) => contractTypeFor(this.kind, type)),
        distinctUntilChanged(),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe(() => this.form.controls.contractId.reset());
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

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      const request = this.toRequest();
      const saved = await firstValueFrom(
        this.existing
          ? this.api.update(this.kind, this.existing.id, request)
          : this.api.create(this.kind, request),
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

  private requireContractFor(type: string | null): void {
    const contract = this.form.controls.contractId;
    contract.setValidators(needsContract(this.kind, type) ? Validators.required : null);
    contract.updateValueAndValidity({ emitEvent: false });
  }

  /** Only admins may name the organization; for others the server uses their own. */
  private unpaidInvoices(
    counterpartyId: number,
    organizationId: number | null,
    contractId: number,
  ): Observable<readonly OpenItem[]> {
    const scope = this.isAdmin() ? organizationId : null;
    return this.settlements.openItems(counterpartyId, scope).pipe(
      map((items) =>
        items.filter(
          (item) =>
            item.documentType === this.kind.settledInvoiceDocument &&
            item.contractId === contractId &&
            item.openAmount > 0,
        ),
      ),
      catchError(() => of([] as readonly OpenItem[])),
    );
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

  private toRequest(): BankDocumentRequest {
    const value = this.form.getRawValue();
    return {
      transactionDateTime: `${value.transactionDateTime}${SECONDS_SUFFIX}`,
      type: requiredValue(value.type),
      organizationId: requiredValue(value.organizationId),
      accountId: requiredValue(value.accountId),
      counterpartyId: requiredValue(value.counterpartyId),
      contractId: needsContract(this.kind, value.type)
        ? requiredValue(value.contractId)
        : undefined,
      counterpartyBankAccountId: value.counterpartyBankAccountId ?? undefined,
      currencyId: requiredValue(value.currencyId),
      amount: requiredValue(value.amount),
      bankCommission: value.bankCommission ?? undefined,
      paymentPurpose: optionalText(value.paymentPurpose),
      description: optionalText(value.description),
      paymentReference: optionalText(value.paymentReference),
      documentNumber: optionalText(value.documentNumber),
      valueDate: optionalText(value.valueDate),
      externalTransactionId: optionalText(value.externalTransactionId),
      bankReference: optionalText(value.bankReference),
      allocations: settlesInvoices(this.kind, value.type)
        ? value.allocations.map(toAllocationRequest)
        : undefined,
    };
  }
}
