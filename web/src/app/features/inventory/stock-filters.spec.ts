import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { StockFilters } from './stock-filters';
import { StockQuery } from './stock.api';

const QUERY: StockQuery = {
  organizationId: 1,
  warehouseId: 1,
  itemId: null,
  lotId: null,
  supplierId: null,
  groupBy: ['WAREHOUSE', 'ITEM'],
};

describe('StockFilters', () => {
  function render(admin: boolean, query: StockQuery = QUERY) {
    TestBed.configureTestingModule({
      imports: [StockFilters],
      providers: [
        { provide: AuthService, useValue: { isAdmin: signal(admin) } },
        {
          provide: ReferenceDataApi,
          useValue: {
            organizations: () => of([{ id: 1, name: 'Bronya LLC' }]),
            warehouses: () =>
              of([
                { id: 1, organizationId: 1, code: 'MAIN', name: 'Main' },
                { id: 2, organizationId: 2, code: 'NORTH', name: 'North' },
              ]),
            items: () =>
              of([
                { id: 3, code: 'CONS', name: 'Consulting', type: 'SERVICE' },
                { id: 4, code: 'CHAIR', name: 'Chair', type: 'GOODS' },
              ]),
            counterparties: () =>
              of([
                { id: 5, name: 'Acme', type: 'CUSTOMER' },
                { id: 6, name: 'Alpha', type: 'SUPPLIER' },
                { id: 7, name: 'Beta', type: 'BOTH' },
              ]),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(StockFilters);
    fixture.componentRef.setInput('query', query);
    fixture.detectChanges();
    return fixture;
  }

  interface Internals {
    warehouses(): readonly { id: number }[];
    goods(): readonly { id: number }[];
    suppliers(): readonly { id: number }[];
    chooseOrganization(id: number | null): void;
    chooseGroupBy(chosen: readonly string[]): void;
  }

  it("offers goods only and, to administrators, the chosen organization's warehouses", () => {
    const filters = render(true).componentInstance as unknown as Internals;

    expect(filters.goods().map((item) => item.id)).toEqual([4]);
    expect(filters.warehouses().map((warehouse) => warehouse.id)).toEqual([1]);
  });

  it('clears the warehouse when the organization changes', () => {
    const fixture = render(true);

    (fixture.componentInstance as unknown as Internals).chooseOrganization(2);

    expect(fixture.componentInstance.query()).toMatchObject({
      organizationId: 2,
      warehouseId: null,
    });
  });

  it('adds the item when grouping by lot', () => {
    const fixture = render(false);

    (fixture.componentInstance as unknown as Internals).chooseGroupBy(['WAREHOUSE', 'LOT']);

    expect(fixture.componentInstance.query().groupBy).toEqual(['WAREHOUSE', 'ITEM', 'LOT']);
  });

  it('shows the organization picker to administrators only', () => {
    const element = render(false).nativeElement as HTMLElement;

    expect(element.querySelector('app-organization-filter')).toBeNull();
  });

  it('offers suppliers only', () => {
    const filters = render(false).componentInstance as unknown as Internals;

    expect(filters.suppliers().map((supplier) => supplier.id)).toEqual([6, 7]);
  });

  it('names the lot a report was opened for and lets the user drop it', () => {
    const fixture = render(false, { ...QUERY, lotId: 9 });
    fixture.componentRef.setInput('lotLabel', 'PI-17');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Lot: PI-17');
    element.querySelector<HTMLButtonElement>('[matChipRemove]')?.click();

    expect(fixture.componentInstance.query().lotId).toBeNull();
  });
});
