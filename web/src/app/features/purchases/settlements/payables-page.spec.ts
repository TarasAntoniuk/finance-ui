import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { PayablesPage } from './payables-page';
import { Payable } from './settlement';
import { SettlementsApi } from './settlements.api';

const PAYABLES: readonly Payable[] = [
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

describe('PayablesPage', () => {
  const api = { payables: vi.fn() };

  function render(admin = false): ComponentFixture<PayablesPage> {
    vi.clearAllMocks();
    api.payables.mockReturnValue(of(PAYABLES));
    TestBed.configureTestingModule({
      imports: [PayablesPage],
      providers: [
        provideRouter([]),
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
    const fixture = TestBed.createComponent(PayablesPage);
    fixture.detectChanges();
    return fixture;
  }

  const text = (fixture: ComponentFixture<PayablesPage>) =>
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

    (fixture.componentInstance as unknown as { open(payable: Payable): void }).open(PAYABLES[0]);

    expect(navigate).toHaveBeenCalledWith(['/settlements/payables', 7], {
      queryParams: { name: 'Acme' },
    });
  });
});
