import { HttpErrorResponse } from '@angular/common/http';
import { SessionExpiredError } from '../auth/session-expired-error';
import { errorMessage } from './error-message';

function httpError(status: number, error: unknown): HttpErrorResponse {
  return new HttpErrorResponse({ status, error });
}

describe('errorMessage', () => {
  it('stays silent for an expired session, which already redirected', () => {
    expect(errorMessage(new SessionExpiredError())).toBeNull();
  });

  it('lists validation errors', () => {
    const error = httpError(400, {
      message: 'Validation failed',
      validationErrors: [{ field: 'amount', message: 'must be positive' }],
    });

    expect(errorMessage(error)).toBe('amount: must be positive');
  });

  it('uses the backend message', () => {
    expect(errorMessage(httpError(409, { message: 'Insufficient balance' }))).toBe(
      'Insufficient balance',
    );
  });

  it('falls back to a generic message', () => {
    expect(errorMessage(new Error('boom'))).toContain('Something went wrong');
  });

  describe.each([
    [
      'a payment post that would overdraw the account',
      422,
      'Insufficient balance: the account balance would fall to -120.00 on or after 2026-11-26',
    ],
    [
      'unposting an invoice that payments settle',
      409,
      'PurchaseInvoice #12 has settlements by other documents (400.00); reverse those documents first',
    ],
    [
      'unposting a payment that invoices were settled against',
      409,
      'BankPayment #4 has settlements by other documents (150.00); reverse those documents first',
    ],
    ['a duplicate item code', 409, "Item already exists with code: 'CONS-H'"],
    [
      'a supplier invoice number already registered',
      409,
      "Purchase invoice already exists with supplierInvoiceNumber: 'A-1'",
    ],
    ['posting a zero-total invoice', 400, 'Invoice total must be positive to post'],
    ['allocations above the payment', 400, 'Allocations 1300 exceed the payment amount 1000'],
  ])('%s', (_, status, message) => {
    it('shows the server message as it is', () => {
      expect(errorMessage(httpError(status, { status, message }))).toBe(message);
    });
  });

  it.each([
    [422, 'This would make an account balance negative.'],
    [409, 'This conflicts with existing records'],
    [400, 'The server rejected these values'],
  ])('explains a %i that came without a server message', (status, text) => {
    expect(errorMessage(httpError(status, null))).toContain(text);
    expect(errorMessage(httpError(status, '<html>Bad gateway</html>'))).toContain(text);
    expect(errorMessage(httpError(status, { message: '' }))).toContain(text);
  });

  it('keeps the generic text for other statuses without a message', () => {
    expect(errorMessage(httpError(500, null))).toContain('Something went wrong');
  });
});
