import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { BankDocumentsApi } from '../banking/bank-documents/bank-documents.api';
import { ReportsApi } from '../reports/reports.api';
import { DashboardData, mainCurrency } from './dashboard-data';

const document = (id: number, organizationId: number, status: string, code = 'EUR') => ({
  id,
  status,
  amount: 10,
  transactionDateTime: '2026-11-03T09:00:00',
  organization: { id: organizationId },
  currency: { code },
});

describe('DashboardData', () => {
  it('keeps posted documents of the own organization in the main currency', async () => {
    const byDateRange = vi
      .fn()
      .mockReturnValueOnce(
        of([document(1, 1, 'POSTED'), document(2, 2, 'POSTED'), document(3, 1, 'POSTED', 'USD')]),
      )
      .mockReturnValueOnce(of([document(4, 1, 'DRAFT'), document(5, 1, 'POSTED')]));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: signal({ organizationId: 1 }) } },
        { provide: BankDocumentsApi, useValue: { byDateRange } },
        {
          provide: ReportsApi,
          useValue: { balances: () => of({ grandTotalByCurrency: { USD: 10, EUR: 5000 } }) },
        },
      ],
    });

    const source = await firstValueFrom(TestBed.inject(DashboardData).load(new Date(2026, 10, 26)));

    expect(byDateRange).toHaveBeenCalledWith(expect.anything(), '2026-06-01', '2026-11-26');
    expect(source.currency).toBe('EUR');
    expect(source.receipts.map((receipt) => receipt.id)).toEqual([1]);
    expect(source.payments.map((payment) => payment.id)).toEqual([5]);
    expect(source.drafts).toBe(1);
  });

  it('picks the currency holding the most money', () => {
    expect(mainCurrency({ grandTotalByCurrency: { USD: 900, EUR: -1000 } })).toBe('EUR');
    expect(mainCurrency({})).toBe('EUR');
  });
});
