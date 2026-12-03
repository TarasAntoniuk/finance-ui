import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { StockBalanceReport, StockApi } from './stock.api';
import { StockBalancesPage } from './stock-balances-page';

const REPORT: StockBalanceReport = {
  lines: [
    {
      warehouse: { id: 1, code: 'MAIN', name: 'Main warehouse' },
      item: { id: 4, code: 'CHAIR', name: 'Office chair', unitCode: 'H87' },
      quantity: 12,
      cost: 1440,
    },
  ],
  totalCost: 1440,
};

describe('StockBalancesPage', () => {
  const balances = vi.fn();

  function render(user: { admin: boolean; organizationId: number | null }) {
    vi.clearAllMocks();
    balances.mockReturnValue(of(REPORT));
    TestBed.configureTestingModule({
      imports: [StockBalancesPage],
      providers: [
        { provide: StockApi, useValue: { balances } },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({ organizationId: user.organizationId }),
            isAdmin: signal(user.admin),
          },
        },
        {
          provide: ReferenceDataApi,
          useValue: {
            organizations: () => of([{ id: 1, name: 'Bronya LLC' }]),
            warehouses: () => of([]),
            items: () => of([]),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(StockBalancesPage);
    fixture.detectChanges();
    return fixture;
  }

  const text = (fixture: ComponentFixture<StockBalancesPage>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  it("loads today's stock of the user's organization by warehouse and item", () => {
    const fixture = render({ admin: false, organizationId: 1 });

    expect(balances).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), {
      organizationId: 1,
      warehouseId: null,
      itemId: null,
      groupBy: ['WAREHOUSE', 'ITEM'],
    });
    expect(text(fixture)).toContain('Stock value');
    expect(text(fixture)).toContain('1,440.00');
    expect(text(fixture)).toContain('12 H87');
    expect(text(fixture)).toContain('CHAIR · Office chair');
  });

  it('waits for an administrator without an organization to choose one', () => {
    const fixture = render({ admin: true, organizationId: null });

    expect(balances).not.toHaveBeenCalled();
    expect(text(fixture)).toContain('Choose an organization to see its stock.');
    expect(text(fixture)).not.toContain('Stock value');
  });

  it('leaves out quantities when items are not grouped', () => {
    const fixture = render({ admin: false, organizationId: 1 });
    const page = fixture.componentInstance as unknown as {
      query: { update(change: (query: object) => object): void };
    };

    page.query.update((query) => ({ ...query, groupBy: ['WAREHOUSE'] }));
    fixture.detectChanges();

    expect(text(fixture)).not.toContain('12 H87');
    expect(balances).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ groupBy: ['WAREHOUSE'] }),
    );
  });
});
