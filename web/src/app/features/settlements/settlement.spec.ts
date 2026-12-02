import {
  CounterpartyDebt,
  OpenItem,
  balanceDirection,
  balanceState,
  debtState,
  documentLabel,
  openItemState,
  totalsByCurrency,
} from './settlement';

const debt = (balance: number, overdue = 0, currencyCode = 'EUR'): CounterpartyDebt => ({
  counterpartyId: 1,
  currencyCode,
  balance,
  overdue,
});

const item = (openAmount: number, overdue = false, contractType = 'SUPPLIER'): OpenItem => ({
  documentType: 'PurchaseInvoice',
  documentId: 12,
  contractType: contractType as OpenItem['contractType'],
  openAmount,
  overdue,
});

describe('settlements', () => {
  it('names the state of a payable or receivable, overdue first', () => {
    expect(debtState(debt(100, 40))).toBe('OVERDUE');
    expect(debtState(debt(100))).toBe('OPEN');
    expect(debtState(debt(-50))).toBe('PREPAID');
    expect(debtState(debt(0))).toBe('SETTLED');
  });

  it('labels the sign of a supplier open item instead of relying on a minus', () => {
    expect(openItemState(item(250))).toBe('UNPAID');
    expect(openItemState(item(250, true))).toBe('OVERDUE');
    expect(openItemState(item(-80))).toBe('PREPAYMENT');
  });

  it('reads customer open items the other way round', () => {
    expect(openItemState(item(-250, false, 'CUSTOMER'))).toBe('UNPAID');
    expect(openItemState(item(-250, true, 'CUSTOMER'))).toBe('OVERDUE');
    expect(openItemState(item(80, false, 'CUSTOMER'))).toBe('PREPAYMENT');
  });

  it('names the document behind an open item', () => {
    expect(documentLabel(item(1))).toBe('Purchase invoice #12');
    expect(documentLabel({ ...item(-1), documentType: 'SalesInvoice' })).toBe('Sales invoice #12');
    expect(documentLabel({ ...item(-1), documentType: 'BankPayment', documentId: 4 })).toBe(
      'Payment #4',
    );
    expect(documentLabel({ ...item(1), documentType: 'BankReceipt', documentId: 5 })).toBe(
      'Receipt #5',
    );
  });

  it('says which way a net balance goes and whether anything is late', () => {
    expect(balanceDirection(10)).toBe('we owe');
    expect(balanceDirection(-10)).toBe('owed to us');
    expect(balanceDirection(0)).toBe('settled');
    expect(balanceState({ balance: -300, overdue: -300 })).toBe('OVERDUE');
    expect(balanceState({ balance: 120, overdue: 0 })).toBe('OPEN');
    expect(balanceState({ balance: 0, overdue: 0 })).toBe('SETTLED');
  });

  it('sums balance and overdue per currency without float drift', () => {
    expect(
      totalsByCurrency([debt(0.1, 0.1), debt(0.2), debt(-30, 0, 'USD'), debt(5, 5, 'USD')]),
    ).toEqual([
      { currency: 'EUR', balance: 0.3, overdue: 0.1 },
      { currency: 'USD', balance: -25, overdue: 5 },
    ]);
  });
});
