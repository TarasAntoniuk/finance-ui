import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { maxDecimals } from '../../../shared/forms/decimal-validators';
import { requiredValue } from '../../../shared/forms/form-values';
import { DocumentAllocation } from './bank-document';

export type AllocationForm = FormGroup<{
  invoiceId: FormControl<number>;
  amount: FormControl<number | null>;
}>;

export type AllocationValue = ReturnType<AllocationForm['getRawValue']>;

const AMOUNT_DECIMALS = 2;
const MIN_AMOUNT = 0.01;
const CENTS = 100;

/** `openAmount` caps the allocation at what is still owed on the invoice, when known. */
export function allocationForm(
  invoiceId: number,
  amount: number | null,
  openAmount?: number,
): AllocationForm {
  const validators = [
    Validators.required,
    Validators.min(MIN_AMOUNT),
    maxDecimals(AMOUNT_DECIMALS),
  ];
  return new FormGroup({
    invoiceId: new FormControl(invoiceId, { nonNullable: true }),
    amount: new FormControl(
      amount,
      openAmount === undefined ? validators : [...validators, Validators.max(openAmount)],
    ),
  });
}

export function allocatedTotal(allocations: readonly { amount: number | null }[]): number {
  const cents = allocations.reduce((sum, allocation) => sum + toCents(allocation.amount ?? 0), 0);
  return cents / CENTS;
}

/** The invoice's open amount, capped by what is left of the payment. */
export function suggestedAmount(
  openAmount: number,
  paymentAmount: number | null,
  allocatedSoFar: number,
): number {
  if (paymentAmount === null) {
    return openAmount;
  }
  const left = Math.max(0, toCents(paymentAmount) - toCents(allocatedSoFar)) / CENTS;
  return Math.min(openAmount, left);
}

/** Group validator: the allocations together may not exceed the payment amount. */
export function allocationsWithinAmount(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const amount = group.get('amount')?.value as number | null;
    const allocations = group.get('allocations') as FormArray<AllocationForm> | null;
    if (amount === null || !allocations) {
      return null;
    }
    const allocated = allocatedTotal(allocations.getRawValue());
    return toCents(allocated) > toCents(amount)
      ? { allocationsExceedAmount: { allocated, amount } }
      : null;
  };
}

export function toAllocationRequest(value: AllocationValue): DocumentAllocation {
  return { invoiceId: value.invoiceId, amount: requiredValue(value.amount) };
}

function toCents(amount: number): number {
  return Math.round(amount * CENTS);
}
