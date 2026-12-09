import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { periodContaining } from '../reports/period';
import { StockApi, StockMovementReport } from './stock.api';
import { StockMovementsPage } from './stock-movements-page';

const CHAIR = { id: 4, code: 'CHAIR', name: 'Office chair', unitCode: 'H87' };
const LOT = { id: 9, label: 'PI-17, Alpha', receivedAt: '2026-11-02T10:00:00' };

const REPORT: StockMovementReport = {
  lines: [
    {
      id: 1,
      dateTime: '2026-11-02T10:00:00',
      warehouse: { id: 1, code: 'MAIN', name: 'Main warehouse' },
      item: CHAIR,
      lot: LOT,
      direction: 'RECEIPT',
      documentType: 'PurchaseInvoice',
      documentId: 17,
      documentLabel: 'PI-17, Alpha',
      storno: false,
      quantity: 10,
      cost: 1200,
      unitCost: 120,
      lotBalanceQuantity: 10,
      lotBalanceCost: 1200,
    },
    {
      id: 2,
      dateTime: '2026-11-05T12:00:00',
      warehouse: { id: 1, code: 'MAIN', name: 'Main warehouse' },
      item: CHAIR,
      lot: LOT,
      direction: 'ISSUE',
      documentType: 'SalesInvoice',
      documentId: 3,
      documentLabel: 'Sales invoice SI-2026-00001, Acme',
      storno: true,
      quantity: -3,
      cost: -360,
      unitCost: 120,
      lotBalanceQuantity: 7,
      lotBalanceCost: 840,
    },
  ],
  openingCost: 0,
  receiptCost: 1200,
  issueCost: 360,
  closingCost: 840,
};

describe('StockMovementsPage', () => {
  const movements = vi.fn();

  function render(queryParams: Record<string, string> = {}) {
    vi.clearAllMocks();
    movements.mockReturnValue(of(REPORT));
    TestBed.configureTestingModule({
      imports: [StockMovementsPage],
      providers: [
        provideRouter([]),
        { provide: StockApi, useValue: { movements } },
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
    const fixture = TestBed.createComponent(StockMovementsPage);
    for (const [name, value] of Object.entries(queryParams)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture;
  }

  const text = (fixture: ComponentFixture<StockMovementsPage>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('loads the current month and shows each movement with its document and lot balance', () => {
    const fixture = render();

    expect(movements).toHaveBeenCalledWith(
      periodContaining('MONTH', new Date()),
      expect.objectContaining({ organizationId: 1, lotId: null }),
    );
    expect(text(fixture)).toContain('Sales invoice SI-2026-00001, Acme · reversal');
    expect(text(fixture)).toContain('-3 H87');
    expect(text(fixture)).toContain('7 H87 · 840.00');
    expect(text(fixture)).toContain('02.11.2026 10:00');
    expect(text(fixture)).toContain('Closing');
    expect(text(fixture)).toContain('840.00');
  });

  it('takes the period and filters of the line it was opened from', () => {
    const fixture = render({
      from: '2026-11-01',
      to: '2026-11-20',
      warehouse: '1',
      item: '4',
      lot: '9',
      supplier: '6',
    });

    expect(movements).toHaveBeenCalledWith(
      { start: '2026-11-01', end: '2026-11-20' },
      expect.objectContaining({
        organizationId: 1,
        warehouseId: 1,
        itemId: 4,
        lotId: 9,
        supplierId: 6,
      }),
    );
    expect(text(fixture)).toContain('Lot: PI-17, Alpha');
  });

  it('opens the invoice behind a movement', () => {
    const fixture = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const page = fixture.componentInstance as unknown as { openDocument(line: object): void };

    page.openDocument(REPORT.lines![1]);
    page.openDocument({ documentType: 'Opening', documentId: 1 });

    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/sales-invoices', 3]);
  });
});
