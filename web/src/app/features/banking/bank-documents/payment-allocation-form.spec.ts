import { FormArray, FormControl, FormGroup } from '@angular/forms';
import {
  AllocationForm,
  allocatedTotal,
  allocationForm,
  allocationsWithinAmount,
  suggestedAmount,
  toAllocationRequest,
} from './payment-allocation-form';

describe('payment allocations', () => {
  it('suggests the open amount, capped by what is left of the payment', () => {
    expect(suggestedAmount(400, 1000, 0)).toBe(400);
    expect(suggestedAmount(400, 1000, 700)).toBe(300);
    expect(suggestedAmount(400, 1000, 1000)).toBe(0);
    expect(suggestedAmount(400, null, 0)).toBe(400);
  });

  it('adds allocations without float drift', () => {
    expect(allocatedTotal([{ amount: 0.1 }, { amount: 0.2 }, { amount: null }])).toBe(0.3);
  });

  it('caps one allocation at the invoice open amount', () => {
    const allocation = allocationForm(12, 500, 400);

    expect(allocation.controls.amount.hasError('max')).toBe(true);
    allocation.controls.amount.setValue(400);
    expect(allocation.valid).toBe(true);
  });

  it('rejects allocations that add up to more than the payment', () => {
    const form = new FormGroup(
      {
        amount: new FormControl<number | null>(500),
        allocations: new FormArray<AllocationForm>([
          allocationForm(12, 300),
          allocationForm(13, 200.01),
        ]),
      },
      { validators: allocationsWithinAmount() },
    );

    expect(form.hasError('allocationsExceedAmount')).toBe(true);
    form.controls.amount.setValue(500.01);
    expect(form.hasError('allocationsExceedAmount')).toBe(false);
  });

  it('maps a row to the request shape', () => {
    expect(toAllocationRequest({ purchaseInvoiceId: 12, amount: 300 })).toEqual({
      purchaseInvoiceId: 12,
      amount: 300,
    });
  });
});
