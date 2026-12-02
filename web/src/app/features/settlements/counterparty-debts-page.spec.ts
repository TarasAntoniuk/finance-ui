import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { CounterpartyDebtsPage } from './counterparty-debts-page';
import {
  CounterpartyDebt,
  PAYABLES,
  RECEIVABLES,
  SETTLEMENT_SIDE,
  SettlementSide,
} from './settlement';
import { SettlementsApi } from './settlements.api';

const DEBTS: readonly CounterpartyDebt[] = [
  {
    counterpartyId: 7,
    counterpartyName: 'Acme',
    currencyCode: 'EUR',
    balance: 1200,
    overdue: 400,
    openItems: 2,
  },
  {
    counterpartyId: 8,
    counterpartyName: 'Globex',
    currencyCode: 'EUR',
    balance: -150,
    overdue: 0,
    openItems: 1,
  },
];

describe('CounterpartyDebtsPage', () => {
  const api = { debts: vi.fn() };

  function render(admin = false, side: SettlementSide = PAYABLES) {
    vi.clearAllMocks();
    api.debts.mockReturnValue(of(DEBTS));
    TestBed.configureTestingModule({
      imports: [CounterpartyDebtsPage],
      providers: [
        provideRouter([]),
        { provide: SETTLEMENT_SIDE, useValue: side },
        { provide: SettlementsApi, useValue: api },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        { provide: AuthService, useValue: { isAdmin: signal(admin) } },
        {
          provide: ReferenceDataApi,
          useValue: { organizations: () => of([{ id: 3, name: 'Bronya LLC' }]) },
        },
      ],
    });
    const fixture = TestBed.createComponent(CounterpartyDebtsPage);
    fixture.detectChanges();
    return fixture;
  }

  const text = (fixture: ComponentFixture<CounterpartyDebtsPage>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('totals each currency at the top with what is overdue', () => {
    const fixture = render();

    expect(text(fixture)).toContain('1,050.00');
    expect(text(fixture)).toContain('400.00 overdue');
  });

  it('marks an overdue supplier and a prepaid one', () => {
    const fixture = render();

    expect(text(fixture)).toContain('Overdue');
    expect(text(fixture)).toContain('Prepaid');
    expect(text(fixture)).toContain('-150.00 EUR');
  });

  it('shows the organization filter to admins only', () => {
    expect(text(render(false))).not.toContain('Organization');
    TestBed.resetTestingModule();
    expect(text(render(true))).toContain('Organization');
  });

  it('opens the open items of a supplier', () => {
    const fixture = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    (fixture.componentInstance as unknown as { open(debt: CounterpartyDebt): void }).open(DEBTS[0]);

    expect(navigate).toHaveBeenCalledWith(['/settlements/payables', 7], {
      queryParams: { name: 'Acme' },
    });
  });

  it('reads receivables and opens a customer under their own route', () => {
    const fixture = render(false, RECEIVABLES);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    (fixture.componentInstance as unknown as { open(debt: CounterpartyDebt): void }).open(DEBTS[0]);

    expect(api.debts).toHaveBeenCalledWith(RECEIVABLES, null);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Receivables');
    expect(navigate).toHaveBeenCalledWith(['/settlements/receivables', 7], {
      queryParams: { name: 'Acme' },
    });
  });
});
