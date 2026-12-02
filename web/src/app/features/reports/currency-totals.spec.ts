import { currencyTotals } from './currency-totals';

describe('currencyTotals', () => {
  it('orders currencies by code and formats amounts', () => {
    expect(currencyTotals({ USD: 10, EUR: 168282.19 })).toEqual([
      { currency: 'EUR', amount: '168,282.19' },
      { currency: 'USD', amount: '10.00' },
    ]);
  });

  it('copes with a missing map', () => {
    expect(currencyTotals(undefined)).toEqual([]);
  });
});
