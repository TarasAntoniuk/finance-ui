import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { maxDecimals } from '../../../shared/forms/decimal-validators';
import { requiredValue } from '../../../shared/forms/form-values';
import { QUANTITY_DECIMALS } from '../../../shared/format/item-codes';
import { ItemPick, roundQuantity } from '../picker/item-picker';
import { StockTransferLine, StockTransferRequest } from './transfers.api';

export const MAX_TRANSFER_LINES = 500;
const MIN_QUANTITY = 0.0001;

export type TransferLineForm = FormGroup<{
  itemId: FormControl<number | null>;
  /** Null moves the oldest lots first. */
  lotId: FormControl<number | null>;
  quantity: FormControl<number | null>;
}>;

export type TransferLineValue = ReturnType<TransferLineForm['getRawValue']>;

export function transferLineForm(line?: StockTransferLine): TransferLineForm {
  return new FormGroup({
    itemId: new FormControl(line?.itemId ?? null, Validators.required),
    lotId: new FormControl<number | null>(line?.lotId ?? null),
    quantity: new FormControl(line?.quantity ?? null, [
      Validators.required,
      Validators.min(MIN_QUANTITY),
      maxDecimals(QUANTITY_DECIMALS),
    ]),
  });
}

export function toTransferLineRequest(
  value: TransferLineValue,
): StockTransferRequest['lines'][number] {
  return {
    itemId: requiredValue(value.itemId),
    lotId: value.lotId ?? undefined,
    quantity: requiredValue(value.quantity),
  };
}

/**
 * Puts the picks into the transfer. A pick joins the line of the same item and lot, fills the first
 * blank line, or becomes a new line, until the line limit. Returns how many picks did not fit.
 */
export function addTransferPicks(
  lines: FormArray<TransferLineForm>,
  picks: readonly ItemPick[],
  maxLines: number,
): number {
  let skipped = 0;
  for (const pick of picks) {
    const same = lines.controls.find((line) => {
      const value = line.getRawValue();
      return value.itemId === pick.itemId && value.lotId === pick.lotId;
    });
    if (same) {
      const quantity = same.getRawValue().quantity ?? 0;
      same.controls.quantity.setValue(roundQuantity(quantity + pick.quantity));
      continue;
    }
    const target =
      lines.controls.find((line) => line.getRawValue().itemId === null) ??
      (lines.length < maxLines ? pushLine(lines) : null);
    if (!target) {
      skipped++;
      continue;
    }
    target.setValue({ itemId: pick.itemId, lotId: pick.lotId, quantity: pick.quantity });
  }
  if (picks.length > skipped) {
    lines.markAsDirty();
  }
  return skipped;
}

function pushLine(lines: FormArray<TransferLineForm>): TransferLineForm {
  const line = transferLineForm();
  lines.push(line);
  return line;
}
