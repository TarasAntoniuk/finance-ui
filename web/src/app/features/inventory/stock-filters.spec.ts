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
  groupBy: ['WAREHOUSE', 'ITEM'],
};

describe('StockFilters', () => {
  function render(admin: boolean) {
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
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(StockFilters);
    fixture.componentRef.setInput('query', QUERY);
    fixture.detectChanges();
    return fixture;
  }

  interface Internals {
    warehouses(): readonly { id: number }[];
    goods(): readonly { id: number }[];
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
});
