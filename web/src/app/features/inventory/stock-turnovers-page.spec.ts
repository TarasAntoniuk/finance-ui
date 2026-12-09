import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { periodContaining } from '../reports/period';
import { StockApi } from './stock.api';
import { StockTurnoversPage } from './stock-turnovers-page';

describe('StockTurnoversPage', () => {
  const turnovers = vi.fn();

  function render(): HTMLElement {
    turnovers.mockReturnValue(
      of({
        lines: [
          {
            item: { id: 4, code: 'CHAIR', name: 'Office chair', unitCode: 'H87' },
            openingQuantity: 2,
            openingCost: 240,
            receiptQuantity: 10,
            receiptCost: 1200,
            issueQuantity: 3,
            issueCost: 360,
            closingQuantity: 9,
            closingCost: 1080,
            closingUnitCost: 120,
          },
        ],
        quantityByUnit: [
          {
            unitCode: 'H87',
            openingQuantity: 2,
            receiptQuantity: 10,
            issueQuantity: 3,
            closingQuantity: 9,
          },
        ],
        openingCost: 240,
        receiptCost: 1200,
        issueCost: 360,
        closingCost: 1080,
      }),
    );
    TestBed.configureTestingModule({
      imports: [StockTurnoversPage],
      providers: [
        provideRouter([]),
        { provide: StockApi, useValue: { turnovers } },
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
    const fixture = TestBed.createComponent(StockTurnoversPage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('loads the current month and shows each stage at cost, with quantities per item', () => {
    const text = render().textContent ?? '';

    expect(turnovers).toHaveBeenCalledWith(
      periodContaining('MONTH', new Date()),
      expect.objectContaining({ organizationId: 1 }),
    );
    for (const label of ['Opening', 'Received', 'Issued', 'Closing']) {
      expect(text).toContain(label);
    }
    expect(text).toContain('10 H87 · 1,200.00');
    expect(text).toContain('1,080.00');
    expect(text).toContain('Unit cost');
    expect(text).toContain('120.00');
    expect(text).toContain('9 H87');
  });

  it('opens the movements of a line for the same period', () => {
    render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const page = TestBed.createComponent(StockTurnoversPage).componentInstance as unknown as {
      openMovements(line: object): void;
    };
    const month = periodContaining('MONTH', new Date());

    page.openMovements({ item: { id: 4 } });

    expect(navigate).toHaveBeenCalledWith(['/inventory/stock-movements'], {
      queryParams: { from: month.start, to: month.end, organization: 1, item: 4 },
    });
  });
});
