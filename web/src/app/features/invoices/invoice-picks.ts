import { AbstractControl, FormArray, FormControl } from '@angular/forms';
import { Item } from '../../core/api/models';
import { ItemPick, roundQuantity } from '../inventory/picker/item-picker';
import { ItemDefaultsTarget, applyItemDefaults, invoiceLineForm } from './invoice-line-form';

/** What a pick needs of a line form: invoice and order lines both have it. */
export interface PickTarget extends ItemDefaultsTarget {
  getRawValue(): {
    readonly itemId: number | null;
    readonly quantity: number | null;
    readonly unitPriceNet: number | null;
  };
  readonly controls: { readonly quantity: FormControl<number | null> };
}

/** A line form of any document the picker fills. */
export type PickLine = PickTarget & AbstractControl;

/**
 * Puts the picks into the document. A pick joins the line of the same item and price, fills the first
 * blank line, or becomes a new line from `createLine`, until the line limit. Returns how many picks
 * did not fit.
 */
export function addPicks<L extends PickLine>(
  lines: FormArray<L>,
  picks: readonly ItemPick[],
  items: readonly Item[],
  maxLines: number,
  createLine: () => L = () => invoiceLineForm() as unknown as L,
): number {
  let skipped = 0;
  for (const pick of picks) {
    const target =
      sameItemLine(lines, pick) ?? blankLine(lines) ?? newLine(lines, maxLines, createLine);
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

function sameItemLine<L extends PickLine>(lines: FormArray<L>, pick: ItemPick): L | null {
  return (
    linesOf(lines).find((line) => {
      const value = line.getRawValue();
      return (
        value.itemId === pick.itemId &&
        (pick.unitPriceNet === null || value.unitPriceNet === pick.unitPriceNet)
      );
    }) ?? null
  );
}

function blankLine<L extends PickLine>(lines: FormArray<L>): L | null {
  return linesOf(lines).find((line) => line.getRawValue().itemId === null) ?? null;
}

/** A generic form array cannot name its control type; the lines are the array's own `L`s. */
function linesOf<L extends PickLine>(lines: FormArray<L>): readonly L[] {
  return lines.controls as readonly L[];
}

function newLine<L extends PickLine>(
  lines: FormArray<L>,
  maxLines: number,
  createLine: () => L,
): L | null {
  if (lines.length >= maxLines) {
    return null;
  }
  const line = createLine();
  line.controls.quantity.setValue(null);
  lines.push(line);
  return line;
}

function fill(line: PickTarget, pick: ItemPick, items: readonly Item[]): void {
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
