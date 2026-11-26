import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Counterparty } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { CounterpartiesApi } from './counterparties.api';
import { CounterpartiesPage } from './counterparties-page';

const SUPPLIER: Counterparty = { id: 3, name: 'Aguas del Valles', code: 'W', type: 'SUPPLIER' };

describe('CounterpartiesPage', () => {
  const api = { list: vi.fn(), activate: vi.fn(), deactivate: vi.fn(), delete: vi.fn() };
  const actions = { run: vi.fn().mockResolvedValue(true), report: vi.fn() };
  const confirmation = { ask: vi.fn() };

  function render(role: 'ADMIN' | 'GUEST'): ComponentFixture<CounterpartiesPage> {
    vi.clearAllMocks();
    api.list.mockReturnValue(
      of({
        content: [SUPPLIER],
        metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: 1 },
      }),
    );
    TestBed.configureTestingModule({
      imports: [CounterpartiesPage],
      providers: [
        { provide: CounterpartiesApi, useValue: api },
        { provide: ActionRunner, useValue: actions },
        { provide: Confirmation, useValue: confirmation },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        {
          provide: AuthService,
          useValue: { canWrite: signal(role === 'ADMIN'), isAdmin: signal(role === 'ADMIN') },
        },
      ],
    });
    const fixture = TestBed.createComponent(CounterpartiesPage);
    fixture.detectChanges();
    return fixture;
  }

  const page = (fixture: ComponentFixture<CounterpartiesPage>) =>
    fixture.componentInstance as unknown as {
      toggleActive(counterparty: Counterparty): Promise<void>;
      remove(counterparty: Counterparty): Promise<void>;
    };

  it('renders the counterparties with their type', () => {
    const text = (render('ADMIN').nativeElement as HTMLElement).textContent;

    expect(text).toContain('Aguas del Valles');
    expect(text).toContain('Supplier');
  });

  it('gives guests no actions', () => {
    const element = render('GUEST').nativeElement as HTMLElement;

    expect(element.querySelector('button[aria-label="Row actions"]')).toBeNull();
    expect(element.textContent).not.toContain('New counterparty');
  });

  it('deactivates an active counterparty', async () => {
    const fixture = render('ADMIN');
    api.deactivate.mockReturnValue(of(null));

    await page(fixture).toggleActive(SUPPLIER);

    expect(api.deactivate).toHaveBeenCalledWith(3);
  });

  it('deletes after confirmation', async () => {
    const fixture = render('ADMIN');
    confirmation.ask.mockResolvedValue(true);
    api.delete.mockReturnValue(of(undefined));

    await page(fixture).remove(SUPPLIER);

    expect(api.delete).toHaveBeenCalledWith(3);
  });
});
