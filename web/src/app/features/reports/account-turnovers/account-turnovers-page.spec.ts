import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { ReportsApi } from '../reports.api';
import { AccountTurnoversPage } from './account-turnovers-page';
import { TurnoverFilters } from './turnover-filters';

describe('AccountTurnoversPage', () => {
  const turnovers = vi.fn();
  const router = { navigate: vi.fn() };

  function render(): ComponentFixture<AccountTurnoversPage> {
    vi.clearAllMocks();
    turnovers.mockReturnValue(
      of({
        accounts: [
          {
            accountId: 900002,
            accountNumber: 'SEED2',
            organizationId: 2,
            closingBalance: 126813.98,
            currencyCode: 'EUR',
          },
        ],
        summaryByCurrency: {
          EUR: {
            totalClosingBalance: 126813.98,
            totalDebitTurnover: 9000,
            totalCreditTurnover: 3000,
          },
        },
      }),
    );
    TestBed.configureTestingModule({
      imports: [AccountTurnoversPage],
      providers: [
        TurnoverFilters,
        { provide: ReportsApi, useValue: { turnovers } },
        { provide: Router, useValue: router },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        { provide: ReferenceDataApi, useValue: { organizations: () => of([]) } },
      ],
    });
    TestBed.inject(TurnoverFilters).period.set({ start: '2026-11-01', end: '2026-11-30' });
    const fixture = TestBed.createComponent(AccountTurnoversPage);
    fixture.detectChanges();
    return fixture;
  }

  const page = (fixture: ComponentFixture<AccountTurnoversPage>) =>
    fixture.componentInstance as unknown as {
      openDetails(row: object): void;
    };

  it('loads the selected month and shows totals with in and out', () => {
    const fixture = render();
    const text = (fixture.nativeElement as HTMLElement).textContent;

    expect(turnovers).toHaveBeenCalledWith({ start: '2026-11-01', end: '2026-11-30' }, null);
    expect(text).toContain('126,813.98');
    expect(text).toContain('In 9,000.00 · Out 3,000.00');
  });

  it('steps to the previous month', () => {
    const fixture = render();

    const previous = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[aria-label="Previous period"]',
    );
    previous?.click();
    fixture.detectChanges();

    expect(turnovers).toHaveBeenLastCalledWith({ start: '2026-10-01', end: '2026-10-31' }, null);
  });

  it('opens the account movements for the same period', () => {
    const fixture = render();

    page(fixture).openDetails({ accountId: 900002, organizationId: 2 });

    expect(router.navigate).toHaveBeenCalledWith(['/reports/account-turnovers', 900002], {
      queryParams: { start: '2026-11-01', end: '2026-11-30', organization: 2 },
    });
  });
});
