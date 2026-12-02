import {
  OpenItem,
  Payable,
  documentLabel,
  openItemState,
  payableState,
  totalsByCurrency,
} from './settlement';

const payable = (balance: number, overdue = 0, currencyCode = 'EUR'): Payable => ({
  counterpartyId: 1,
  currencyCode,
  balance,
  overdue,
});

const item = (openAmount: number, overdue = false): OpenItem => ({
  documentType: 'PurchaseInvoice',
  documentId: 12,
  openAmount,
  overdue,
});

describe('settlements', () => {
  it('names the payable state, overdue first', () => {
    expect(payableState(payable(100, 40))).toBe('OVERDUE');
    expect(payableState(payable(100))).toBe('OPEN');
    expect(payableState(payable(-50))).toBe('PREPAID');
    expect(payableState(payable(0))).toBe('SETTLED');
  });

  it('labels the sign of an open item instead of relying on a minus', () => {
    expect(openItemState(item(250))).toBe('UNPAID');
    expect(openItemState(item(250, true))).toBe('OVERDUE');
    expect(openItemState(item(-80))).toBe('PREPAYMENT');
  });

  it('names the document behind an open item', () => {
    expect(documentLabel(item(1))).toBe('Invoice #12');
    expect(documentLabel({ ...item(-1), documentType: 'BankPayment', documentId: 4 })).toBe(
      'Payment #4',
    );
  });

  it('sums balance and overdue per currency without float drift', () => {
    expect(
      totalsByCurrency([
        payable(0.1, 0.1),
        payable(0.2),
        payable(-30, 0, 'USD'),
        payable(5, 5, 'USD'),
      ]),
    ).toEqual([
      { currency: 'EUR', balance: 0.3, overdue: 0.1 },
      { currency: 'USD', balance: -25, overdue: 5 },
    ]);
  });
});
