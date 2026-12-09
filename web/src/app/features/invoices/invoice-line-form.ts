import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Item, VatCategory } from '../../core/api/models';
import { maxDecimals } from '../../shared/forms/decimal-validators';
import { QUANTITY_DECIMALS } from '../../shared/format/item-codes';
import { optionalText, requiredValue } from '../../shared/forms/form-values';
import { InvoiceLine, InvoiceLineRequest } from './invoice';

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
  /** Purchase invoices only: the confirmed order line this line delivers. */
  purchaseOrderLineId: FormControl<number | null>;
  purchaseOrderId: FormControl<number | null>;
}>;

/** What a line form starts from: a saved invoice line, or an order line it delivers. */
export type InvoiceLineSource = Pick<
  InvoiceLine,
  | 'itemId'
  | 'description'
  | 'quantity'
  | 'unitCode'
  | 'unitPriceNet'
  | 'vatCategory'
  | 'vatRate'
  | 'purchaseOrderLineId'
  | 'purchaseOrderId'
>;

export type InvoiceLineValue = ReturnType<InvoiceLineForm['getRawValue']>;

export function invoiceLineForm(line?: InvoiceLineSource): InvoiceLineForm {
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
    purchaseOrderLineId: new FormControl<number | null>(line?.purchaseOrderLineId ?? null),
    purchaseOrderId: new FormControl<number | null>(line?.purchaseOrderId ?? null),
  });
}

/** The priced fields every document line form has, for code that fills any of them. */
export interface LinePatch {
  itemId?: number | null;
  quantity?: number | null;
  unitPriceNet?: number | null;
  unitCode?: string;
  vatCategory?: VatCategory | null;
  vatRate?: number | null;
}

/** A line form whose unit and VAT come from its item. */
export interface ItemDefaultsTarget {
  patchValue(value: LinePatch): void;
}

/** Fills unit and VAT from the chosen item; they stay editable for this line. */
export function applyItemDefaults(line: ItemDefaultsTarget, item: Item | undefined): void {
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
export function toLineRequest(value: InvoiceLineValue): InvoiceLineRequest {
  const hasVat = value.vatCategory !== null && value.vatRate !== null;
  return {
    itemId: requiredValue(value.itemId),
    quantity: requiredValue(value.quantity),
    unitPriceNet: requiredValue(value.unitPriceNet),
    description: optionalText(value.description),
    unitCode: optionalText(value.unitCode),
    vatCategory: hasVat ? (value.vatCategory ?? undefined) : undefined,
    vatRate: hasVat ? (value.vatRate ?? undefined) : undefined,
    purchaseOrderLineId: value.purchaseOrderLineId ?? undefined,
  };
}
