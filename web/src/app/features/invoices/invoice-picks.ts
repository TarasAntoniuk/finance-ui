import { FormArray } from '@angular/forms';
import { Item } from '../../core/api/models';
import { ItemPick, roundQuantity } from '../inventory/picker/item-picker';
import { InvoiceLineForm, applyItemDefaults, invoiceLineForm } from './invoice-line-form';

/**
 * Puts the picks into the invoice. A pick joins the line of the same item and price, fills the first
 * blank line, or becomes a new line, until the line limit. Returns how many picks did not fit.
 */
export function addPicks(
  lines: FormArray<InvoiceLineForm>,
  picks: readonly ItemPick[],
  items: readonly Item[],
  maxLines: number,
): number {
  let skipped = 0;
  for (const pick of picks) {
    const target = sameItemLine(lines, pick) ?? blankLine(lines) ?? newLine(lines, maxLines);
    if (!target) {
      skipped++;
      continue;
    }
    fill(target, pick, items);
  }
  if (picks.length > skipped) {
    lines.markAsDirty();
  }
  return skipped;
}

function sameItemLine(lines: FormArray<InvoiceLineForm>, pick: ItemPick): InvoiceLineForm | null {
  return (
    lines.controls.find((line) => {
      const value = line.getRawValue();
      return (
        value.itemId === pick.itemId &&
        (pick.unitPriceNet === null || value.unitPriceNet === pick.unitPriceNet)
      );
    }) ?? null
  );
}

function blankLine(lines: FormArray<InvoiceLineForm>): InvoiceLineForm | null {
  return lines.controls.find((line) => line.getRawValue().itemId === null) ?? null;
}

function newLine(lines: FormArray<InvoiceLineForm>, maxLines: number): InvoiceLineForm | null {
  if (lines.length >= maxLines) {
    return null;
  }
  const line = invoiceLineForm();
  line.controls.quantity.setValue(null);
  lines.push(line);
  return line;
}

function fill(line: InvoiceLineForm, pick: ItemPick, items: readonly Item[]): void {
  const value = line.getRawValue();
  if (value.itemId === pick.itemId) {
    line.controls.quantity.setValue(roundQuantity((value.quantity ?? 0) + pick.quantity));
    return;
  }
  line.patchValue({
    itemId: pick.itemId,
    quantity: pick.quantity,
    unitPriceNet: pick.unitPriceNet ?? value.unitPriceNet,
  });
  applyItemDefaults(
    line,
    items.find((item) => item.id === pick.itemId),
  );
}
