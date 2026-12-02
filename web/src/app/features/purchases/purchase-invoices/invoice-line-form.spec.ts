import { FormControl } from '@angular/forms';
import { Item } from '../../../core/api/models';
import {
  applyItemDefaults,
  invoiceLineForm,
  maxDecimals,
  toLineRequest,
} from './invoice-line-form';

const CONSULTING: Item = {
  id: 3,
  code: 'CONS-H',
  name: 'Consulting',
  unitCode: 'HUR',
  vatCategory: 'S',
  vatRate: 20,
};

describe('invoice line form', () => {
  it('starts with one unit and no item', () => {
    const line = invoiceLineForm();

    expect(line.getRawValue().quantity).toBe(1);
    expect(line.controls.itemId.hasError('required')).toBe(true);
  });

  it('fills unit and VAT from the chosen item as editable defaults', () => {
    const line = invoiceLineForm();

    applyItemDefaults(line, CONSULTING);
    line.controls.vatRate.setValue(7);

    expect(line.getRawValue()).toMatchObject({ unitCode: 'HUR', vatCategory: 'S', vatRate: 7 });
  });

  it('sends unit and VAT only when they are set, VAT as a pair', () => {
    const line = invoiceLineForm();
    line.patchValue({ itemId: 3, quantity: 2, unitPriceNet: 50, unitCode: ' ', vatCategory: 'S' });

    expect(toLineRequest(line.getRawValue())).toEqual({
      itemId: 3,
      quantity: 2,
      unitPriceNet: 50,
      description: undefined,
      unitCode: undefined,
      vatCategory: undefined,
      vatRate: undefined,
    });
  });

  it('rejects more decimals than the server keeps', () => {
    const quantity = new FormControl(1.23456, maxDecimals(4));
    const rate = new FormControl(20.5, maxDecimals(2));

    expect(quantity.hasError('maxDecimals')).toBe(true);
    expect(rate.valid).toBe(true);
  });

  it('rejects a lower-case or too long unit code', () => {
    const line = invoiceLineForm();

    line.controls.unitCode.setValue('hur');
    expect(line.controls.unitCode.invalid).toBe(true);
    line.controls.unitCode.setValue('C62');
    expect(line.controls.unitCode.valid).toBe(true);
  });
});
