import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Item, VatCategory } from '../../../core/api/models';
import { optionalText, requiredValue } from '../../../shared/forms/form-values';
import { PurchaseInvoiceLine, PurchaseInvoiceLineRequest } from './purchase-invoice';

export const QUANTITY_DECIMALS = 4;
export const PRICE_DECIMALS = 4;
export const RATE_DECIMALS = 2;
export const MIN_QUANTITY = 0.0001;
export const MAX_VAT_RATE = 100;
export const MAX_LINE_DESCRIPTION = 500;
export const UNIT_CODE_PATTERN = /^[A-Z0-9]{2,3}$/;

export type InvoiceLineForm = FormGroup<{
  itemId: FormControl<number | null>;
  description: FormControl<string>;
  quantity: FormControl<number | null>;
  unitCode: FormControl<string>;
  unitPriceNet: FormControl<number | null>;
  vatCategory: FormControl<VatCategory | null>;
  vatRate: FormControl<number | null>;
}>;

export type InvoiceLineValue = ReturnType<InvoiceLineForm['getRawValue']>;

export function invoiceLineForm(line?: PurchaseInvoiceLine): InvoiceLineForm {
  return new FormGroup({
    itemId: new FormControl(line?.itemId ?? null, Validators.required),
    description: new FormControl(line?.description ?? '', {
      nonNullable: true,
      validators: Validators.maxLength(MAX_LINE_DESCRIPTION),
    }),
    quantity: new FormControl(line?.quantity ?? 1, [
      Validators.required,
      Validators.min(MIN_QUANTITY),
      maxDecimals(QUANTITY_DECIMALS),
    ]),
    unitCode: new FormControl(line?.unitCode ?? '', {
      nonNullable: true,
      validators: Validators.pattern(UNIT_CODE_PATTERN),
    }),
    unitPriceNet: new FormControl(line?.unitPriceNet ?? null, [
      Validators.required,
      Validators.min(0),
      maxDecimals(PRICE_DECIMALS),
    ]),
    vatCategory: new FormControl<VatCategory | null>(line?.vatCategory ?? null),
    vatRate: new FormControl(line?.vatRate ?? null, [
      Validators.min(0),
      Validators.max(MAX_VAT_RATE),
      maxDecimals(RATE_DECIMALS),
    ]),
  });
}

/** Fills unit and VAT from the chosen item; they stay editable for this line. */
export function applyItemDefaults(line: InvoiceLineForm, item: Item | undefined): void {
  if (!item) {
    return;
  }
  line.patchValue({
    unitCode: item.unitCode ?? '',
    vatCategory: item.vatCategory ?? null,
    vatRate: item.vatRate ?? null,
  });
}

/** Blank unit or VAT means "take it from the item"; category and rate go together or not at all. */
export function toLineRequest(value: InvoiceLineValue): PurchaseInvoiceLineRequest {
  const hasVat = value.vatCategory !== null && value.vatRate !== null;
  return {
    itemId: requiredValue(value.itemId),
    quantity: requiredValue(value.quantity),
    unitPriceNet: requiredValue(value.unitPriceNet),
    description: optionalText(value.description),
    unitCode: optionalText(value.unitCode),
    vatCategory: hasVat ? (value.vatCategory ?? undefined) : undefined,
    vatRate: hasVat ? (value.vatRate ?? undefined) : undefined,
  };
}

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
