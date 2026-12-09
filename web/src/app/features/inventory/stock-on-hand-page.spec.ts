import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { StockApi } from './stock.api';
import { StockOnHandPage } from './stock-on-hand-page';

describe('StockOnHandPage', () => {
  const availability = vi.fn();

  function render(): HTMLElement {
    availability.mockReturnValue(
      of([
        {
          warehouse: { id: 1, code: 'MAIN', name: 'Main warehouse' },
          item: { id: 9, code: 'LAPTOP-14', name: 'Laptop', unitCode: 'H87' },
          onHand: 10,
          reserved: 4,
          free: 6,
        },
      ]),
    );
    TestBed.configureTestingModule({
      imports: [StockOnHandPage],
      providers: [
        { provide: StockApi, useValue: { availability } },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        {
          provide: AuthService,
          useValue: { currentUser: signal({ organizationId: 1 }), isAdmin: signal(false) },
        },
        {
          provide: ReferenceDataApi,
          useValue: {
            organizations: () => of([]),
            warehouses: () => of([]),
            items: () => of([]),
            counterparties: () => of([]),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(StockOnHandPage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows on hand, reserved and free stock without grouping choices', () => {
    const element = render();
    const text = element.textContent ?? '';

    expect(availability).toHaveBeenCalledWith(expect.objectContaining({ organizationId: 1 }));
    for (const value of ['On hand', 'Reserved', 'Free', '10 H87', '4 H87', '6 H87']) {
      expect(text).toContain(value);
    }
    expect(text).not.toContain('Group by');
  });
});
