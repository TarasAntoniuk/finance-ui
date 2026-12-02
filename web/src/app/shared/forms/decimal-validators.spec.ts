import { FormControl } from '@angular/forms';
import { maxDecimals } from './decimal-validators';

describe('maxDecimals', () => {
  it('rejects more decimals than allowed', () => {
    expect(new FormControl(1.23456, maxDecimals(4)).hasError('maxDecimals')).toBe(true);
    expect(new FormControl(20.5, maxDecimals(2)).valid).toBe(true);
  });

  it('leaves empty values to the required validator', () => {
    expect(new FormControl<number | null>(null, maxDecimals(2)).valid).toBe(true);
  });
});
