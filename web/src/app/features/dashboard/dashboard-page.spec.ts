import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { BalanceItem, ReportsApi } from '../reports/reports.api';
import { DASHBOARD_ACCOUNT_LIMIT, DashboardPage, topAccounts } from './dashboard-page';

const account = (accountNumber: string, balance: number): BalanceItem => ({
  accountNumber,
  balance,
  currencyCode: 'EUR',
});

describe('topAccounts', () => {
  it('keeps the largest absolute balances', () => {
    const accounts = [account('A', 5), account('B', -500), account('C', 50)];

    expect(topAccounts(accounts).map((item) => item.accountNumber)).toEqual(['B', 'C', 'A']);
  });

  it('caps the list', () => {
    const many = Array.from({ length: 12 }, (_, index) => account(`A${index}`, index));

    expect(topAccounts(many).length).toBe(DASHBOARD_ACCOUNT_LIMIT);
  });
});

describe('DashboardPage', () => {
  it('scopes balances to the user organization and shows currency totals', () => {
    const balances = vi
      .fn()
      .mockReturnValue(
        of({ accounts: [account('ES01', 168282.19)], grandTotalByCurrency: { EUR: 168282.19 } }),
      );
    TestBed.configureTestingModule({
      imports: [DashboardPage],
      providers: [
        provideRouter([]),
        { provide: ReportsApi, useValue: { balances } },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        { provide: AuthService, useValue: { currentUser: signal({ organizationId: 1 }) } },
      ],
    });
    const fixture = TestBed.createComponent(DashboardPage);
    fixture.detectChanges();

    expect(balances).toHaveBeenCalledWith(expect.any(String), 1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('168,282.19');
  });
});
