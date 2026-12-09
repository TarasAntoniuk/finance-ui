import { FormControl, FormGroup } from '@angular/forms';
import {
  InvoiceLineForm,
  InvoiceLineValue,
  invoiceLineForm,
  toLineRequest,
} from '../invoices/invoice-line-form';
import { PurchaseOrder, PurchaseOrderLine, PurchaseOrderLineRequest } from './purchase-orders.api';

export const MAX_ORDER_LINES = 500;

/** An invoice line plus where and when it is expected; null takes the order's date and warehouse. */
export type OrderLineForm = FormGroup<
  InvoiceLineForm['controls'] & {
    deliveryDate: FormControl<string>;
    warehouseId: FormControl<number | null>;
  }
>;

export type OrderLineValue = InvoiceLineValue & {
  readonly deliveryDate: string;
  readonly warehouseId: number | null;
};

export function orderLineForm(line?: PurchaseOrderLine): OrderLineForm {
  return new FormGroup({
    ...invoiceLineForm(line).controls,
    deliveryDate: new FormControl(line?.deliveryDate ?? '', { nonNullable: true }),
    warehouseId: new FormControl<number | null>(line?.warehouseId ?? null),
  });
}

/**
 * Lines name their own date and warehouse only while the user splits them; otherwise they take the
 * order's.
 */
export function toOrderLineRequest(
  value: OrderLineValue,
  perLine: boolean,
): PurchaseOrderLineRequest {
  return {
    ...toLineRequest(value),
    deliveryDate: perLine && value.deliveryDate ? value.deliveryDate : undefined,
    warehouseId: perLine ? (value.warehouseId ?? undefined) : undefined,
  };
}

/** True when a saved order already names a date or warehouse on some line. */
export function hasOwnSchedule(order: PurchaseOrder | null): boolean {
  return (order?.lines ?? []).some(
    (line) => line.deliveryDate !== undefined || line.warehouseId !== undefined,
  );
}

/** Copies the order's date and warehouse onto lines that do not name their own yet. */
export function fillSchedule(
  lines: readonly OrderLineForm[],
  deliveryDate: string,
  warehouseId: number | null,
): void {
  for (const line of lines) {
    const value = line.getRawValue();
    line.patchValue({
      deliveryDate: value.deliveryDate || deliveryDate,
      warehouseId: value.warehouseId ?? warehouseId,
    });
  }
}

/** Lines still to receive, as an invoice would take them: what is left at the ordered price. */
export function remainingLines(order: PurchaseOrder): readonly PurchaseOrderLine[] {
  return (order.lines ?? []).filter((line) => (line.remainingQuantity ?? 0) > 0);
}
