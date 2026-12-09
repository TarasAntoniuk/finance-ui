import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Observable, of, throwError } from 'rxjs';
import { Item } from '../../../core/api/models';
import { ActionRunner } from '../../../core/errors/action-runner';
import { PurchaseOrdersApi } from '../../purchase-orders/purchase-orders.api';
import { StockApi } from '../stock.api';
import { ItemPickerData, ItemPickerDialog } from './item-picker-dialog';

const ITEMS: readonly Item[] = [
  { id: 1, code: 'LAPTOP-14', name: 'Laptop', type: 'GOODS', unitCode: 'H87' },
  { id: 2, code: 'MONITOR-27', name: 'Monitor', type: 'GOODS', unitCode: 'H87' },
  { id: 3, code: 'SETUP', name: 'Installation', type: 'SERVICE', unitCode: 'HUR' },
];

const AVAILABILITY = [
  { warehouse: { id: 4 }, item: { id: 1 }, onHand: 10, reserved: 3, free: 7 },
  { warehouse: { id: 9 }, item: { id: 2 }, onHand: 5, reserved: 0, free: 5 },
];

const BALANCES = {
  lines: [
    {
      warehouse: { id: 4 },
      item: { id: 1 },
      lot: { id: 12, label: 'Purchase invoice INV-2', receivedAt: '2026-05-06T00:00:00' },
      quantity: 4,
      unitCost: 1200,
    },
    {
      warehouse: { id: 4 },
      item: { id: 1 },
      lot: { id: 11, label: 'Purchase invoice INV-1', receivedAt: '2026-05-04T00:00:00' },
      quantity: 6,
      unitCost: 1000,
    },
  ],
};

const INCOMING = [
  {
    orderId: 31,
    supplierName: 'Acme',
    itemId: 2,
    deliveryDate: '2026-12-28',
    remainingQuantity: 4,
  },
  {
    orderId: 30,
    supplierName: 'Globex',
    itemId: 2,
    deliveryDate: '2026-12-20',
    remainingQuantity: 6,
  },
];

describe('ItemPickerDialog', () => {
  const close = vi.fn();
  const availability = vi.fn();
  const balances = vi.fn();
  const incoming = vi.fn();
  const report = vi.fn();

  function render(
    data: Partial<ItemPickerData> = {},
    stock: Observable<unknown> = of(AVAILABILITY),
    lots: Observable<unknown> = of(BALANCES),
    orders: Observable<unknown> = of(INCOMING),
  ): ComponentFixture<ItemPickerDialog> {
    vi.clearAllMocks();
    availability.mockReturnValue(stock);
    balances.mockReturnValue(lots);
    incoming.mockReturnValue(orders);
    TestBed.configureTestingModule({
      imports: [ItemPickerDialog],
      providers: [
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            items: ITEMS,
            inDocument: new Map([[1, 2]]),
            stockOf: { organizationId: 1, warehouseId: 4 },
            lots: 'show',
            withPrice: true,
            ...data,
          },
        },
        { provide: MatDialogRef, useValue: { close } },
        { provide: StockApi, useValue: { availability, balances } },
        { provide: PurchaseOrdersApi, useValue: { incoming } },
        { provide: ActionRunner, useValue: { report } },
      ],
    });
    const fixture = TestBed.createComponent(ItemPickerDialog);
    fixture.detectChanges();
    return fixture;
  }

  function rows(fixture: ComponentFixture<ItemPickerDialog>): HTMLTableRowElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('tbody tr'));
  }

  function itemRows(fixture: ComponentFixture<ItemPickerDialog>): HTMLTableRowElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('tbody tr.picker__row'));
  }

  function lotRows(fixture: ComponentFixture<ItemPickerDialog>): HTMLTableRowElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('tbody tr.picker__lot'));
  }

  function type(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function inputs(row: HTMLTableRowElement): HTMLInputElement[] {
    return Array.from(row.querySelectorAll('input'));
  }

  function expand(fixture: ComponentFixture<ItemPickerDialog>, row: HTMLTableRowElement): void {
    (row.querySelector('.picker__expand') as HTMLButtonElement).click();
    fixture.detectChanges();
  }

  function addButton(fixture: ComponentFixture<ItemPickerDialog>): HTMLButtonElement {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).at(
      -1,
    ) as HTMLButtonElement;
  }

  it('asks for the stock and the lots of the document warehouse', () => {
    render();

    expect(availability).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 1, warehouseId: 4, itemId: null }),
    );
    expect(balances).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ warehouseId: 4, groupBy: ['WAREHOUSE', 'ITEM', 'LOT'] }),
    );
  });

  it('shows free stock, what is on hand, the lot count and what the document holds', () => {
    const fixture = render();
    const [laptop, monitor, setup] = itemRows(fixture).map((row) => row.textContent ?? '');

    expect(laptop).toContain('7');
    expect(laptop).toContain('10');
    expect(laptop).toMatch(/2 lots|2 партії/);
    expect(laptop).toMatch(/2 in document|у документі 2/);
    // The monitor is stocked in another warehouse only.
    expect(monitor).toContain('0');
    expect(setup).toMatch(/service|послуга/);
  });

  it('lists the lots of an item oldest first when expanded, without quantities to show only', () => {
    const fixture = render();

    expect(lotRows(fixture)).toHaveLength(0);
    expand(fixture, itemRows(fixture)[0]);

    const lots = lotRows(fixture);
    expect(lots.map((row) => row.textContent)).toEqual([
      expect.stringContaining('INV-1'),
      expect.stringContaining('INV-2'),
    ]);
    expect(lots[0].textContent).toContain('6');
    expect(inputs(lots[0])).toHaveLength(0);

    expand(fixture, itemRows(fixture)[0]);
    expect(lotRows(fixture)).toHaveLength(0);
  });

  it('takes quantities per lot when lots are picked, and warns beyond the lot', () => {
    const fixture = render({ lots: 'pick', withPrice: false });
    expand(fixture, itemRows(fixture)[0]);
    const [first, second] = lotRows(fixture);

    type(inputs(second)[0], '5');
    (first.querySelector('button') as HTMLButtonElement).click();
    type(inputs(itemRows(fixture)[0])[0], '1');
    fixture.detectChanges();

    expect(lotRows(fixture)[1].querySelector('.picker__warning')?.textContent).toContain('1');
    expect(itemRows(fixture)[0].querySelector('.picker__warning')?.textContent).toContain('2');
    expect(fixture.nativeElement.querySelectorAll('th')).toHaveLength(3);

    addButton(fixture).click();
    expect(close).toHaveBeenCalledWith([
      { itemId: 1, lotId: 12, quantity: 5, unitPriceNet: null },
      { itemId: 1, lotId: 11, quantity: 1, unitPriceNet: null },
      { itemId: 1, lotId: null, quantity: 1, unitPriceNet: null },
    ]);
  });

  it('shows what confirmed orders bring, soonest first, under the item', () => {
    const fixture = render();
    const monitor = itemRows(fixture)[1];

    expect(incoming).toHaveBeenCalledWith({ organizationId: 1, warehouseId: 4 });
    expect(monitor.textContent).toMatch(/10 on the way|В дорозі 10/);
    expect(monitor.textContent).toMatch(/2 orders|2 замовлення/);

    expand(fixture, monitor);
    const orders: HTMLTableRowElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('tbody tr.picker__order'),
    );
    expect(orders.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Globex'),
      expect.stringContaining('Acme'),
    ]);
    expect(orders[0].textContent).toContain('+6');
    expect(orders[0].textContent).toMatch(/Order #30|Замовлення № 30/);
  });

  it('still shows stock when orders on the way cannot be loaded', () => {
    const fixture = render(
      {},
      of(AVAILABILITY),
      of(BALANCES),
      throwError(() => new Error('down')),
    );

    expect(report).not.toHaveBeenCalled();
    expect(itemRows(fixture)[0].textContent).toContain('7');
    expect(fixture.nativeElement.querySelector('tr.picker__order')).toBeNull();
  });

  it('filters by text and by free stock', () => {
    const fixture = render();
    const search = fixture.nativeElement.querySelector('.picker__search input') as HTMLInputElement;

    type(search, 'lap');
    fixture.detectChanges();
    expect(itemRows(fixture)).toHaveLength(1);

    type(search, '');
    fixture.nativeElement.querySelector('mat-slide-toggle button').click();
    fixture.detectChanges();
    expect(itemRows(fixture).map((row) => row.textContent)).toEqual([
      expect.stringContaining('LAPTOP-14'),
      expect.stringContaining('SETUP'),
    ]);

    type(search, 'zzz');
    fixture.detectChanges();
    expect(rows(fixture)[0].textContent).toMatch(/Nothing found|Нічого не знайдено/);
  });

  it('warns when the document would take more than is free', () => {
    const fixture = render();
    const [quantity] = inputs(itemRows(fixture)[0]);

    type(quantity, '6');
    fixture.detectChanges();

    expect(itemRows(fixture)[0].querySelector('.picker__warning')?.textContent).toContain('1');
  });

  it('closes with the picked items, quantities and prices', () => {
    const fixture = render();
    const [laptop, , setup] = itemRows(fixture);

    expect(addButton(fixture).disabled).toBe(true);
    type(inputs(laptop)[0], '2');
    type(inputs(laptop)[1], '899,90');
    (setup.querySelector('button') as HTMLButtonElement).click();
    (setup.querySelector('button') as HTMLButtonElement).click();
    type(inputs(itemRows(fixture)[1])[0], 'abc');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toMatch(/2 items picked|Обрано 2 позиції/);
    addButton(fixture).click();

    expect(close).toHaveBeenCalledWith([
      { itemId: 1, lotId: null, quantity: 2, unitPriceNet: 899.9 },
      { itemId: 3, lotId: null, quantity: 2, unitPriceNet: null },
    ]);
  });

  it('hides stock and lots without a warehouse and does not ask for them', () => {
    const fixture = render({ stockOf: null });

    expect(availability).not.toHaveBeenCalled();
    expect(balances).not.toHaveBeenCalled();
    expect(incoming).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('mat-slide-toggle')).toBeNull();
    expect(fixture.nativeElement.querySelector('.picker__expand')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('th')).toHaveLength(3);
  });

  it('still shows stock when the lots cannot be loaded', () => {
    const fixture = render(
      {},
      of(AVAILABILITY),
      throwError(() => new Error('down')),
    );

    expect(report).not.toHaveBeenCalled();
    expect(itemRows(fixture)[0].textContent).toContain('7');
    expect(itemRows(fixture)[0].querySelector('.picker__expand')).toBeNull();
  });

  it('reports a failed stock request and still lets the user pick', () => {
    const fixture = render(
      {},
      throwError(() => new Error('down')),
    );

    expect(report).toHaveBeenCalled();
    expect(itemRows(fixture)).toHaveLength(3);
  });
});
