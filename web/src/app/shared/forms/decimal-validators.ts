import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Rejects numbers with more decimals than the server keeps. */
export function maxDecimals(digits: number): ValidatorFn {
  return (control: AbstractControl<number | null>): ValidationErrors | null => {
    const value = control.value;
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return null;
    }
    const decimals = String(value).split('.')[1]?.length ?? 0;
    return decimals > digits ? { maxDecimals: { digits } } : null;
  };
}
