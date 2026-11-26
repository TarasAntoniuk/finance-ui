import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { ReportsApi, TurnoverDetails } from '../reports.api';
import { AccountTurnoverDetailsPage, movementColumns } from './account-turnover-details-page';

const DETAILS: TurnoverDetails = {
  accountId: 900002,
  accountNumber: 'SEED2',
  accountName: 'Bronya FPE - operating EUR',
  currency: 'EUR',
  openingBalance: 132000,
  closingBalance: 138000,
  movements: [
    {
      eventId: 1,
      documentId: 61,
      documentType: 'BankReceipt',
      documentDate: '2026-11-03T09:00:00',
      debit: 9000,
      credit: 0,
      runningBalance: 141000,
    },
    {
      eventId: 2,
      documentId: 19,
      documentType: 'BankPayment',
      documentDate: '2026-11-10T10:00:00',
      debit: 0,
      credit: 3000,
      runningBalance: 138000,
    },
  ],
};

describe('AccountTurnoverDetailsPage', () => {
  function render(isHandset: boolean) {
    const turnoverDetails = vi.fn().mockReturnValue(of(DETAILS));
    TestBed.configureTestingModule({
      imports: [AccountTurnoverDetailsPage],
      providers: [
        provideRouter([]),
        { provide: ReportsApi, useValue: { turnoverDetails } },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        { provide: Viewport, useValue: { isHandset: signal(isHandset) } },
      ],
    });
    const fixture = TestBed.createComponent(AccountTurnoverDetailsPage);
    fixture.componentRef.setInput('accountId', '900002');
    fixture.componentRef.setInput('start', '2026-11-01');
    fixture.componentRef.setInput('end', '2026-11-30');
    fixture.componentRef.setInput('organization', '2');
    fixture.detectChanges();
    return { turnoverDetails, text: (fixture.nativeElement as HTMLElement).textContent ?? '' };
  }

  it('loads the account for the period from the route', () => {
    const { turnoverDetails } = render(false);

    expect(turnoverDetails).toHaveBeenCalledWith(
      900002,
      { start: '2026-11-01', end: '2026-11-30' },
      2,
    );
  });

  it('summarises the period', () => {
    const { text } = render(false);

    expect(text).toContain('Opening · EUR132,000.00');
    expect(text).toContain('In · EUR9,000.00');
    expect(text).toContain('Out · EUR3,000.00');
    expect(text).toContain('Closing · EUR138,000.00');
  });

  it('names documents and signs the change on phone cards', () => {
    const { text } = render(true);

    expect(text).toContain('Receipt #61');
    expect(text).toContain('+9,000.00 EUR');
    expect(text).toContain('−3,000.00 EUR');
  });

  it('keeps the phone-only change column off the table', () => {
    const change = movementColumns(() => 'EUR').find((column) => column.key === 'change');

    expect(change?.desktop).toBe(false);
  });
});
