import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Observable, of, throwError } from 'rxjs';
import { Item } from '../../core/api/models';
import { ActionRunner } from '../../core/errors/action-runner';
import { StockApi } from '../inventory/stock.api';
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

describe('ItemPickerDialog', () => {
  const close = vi.fn();
  const availability = vi.fn();
  const report = vi.fn();

  function render(
    data: Partial<ItemPickerData> = {},
    stock: Observable<unknown> = of(AVAILABILITY),
  ): ComponentFixture<ItemPickerDialog> {
    vi.clearAllMocks();
    availability.mockReturnValue(stock);
    TestBed.configureTestingModule({
      imports: [ItemPickerDialog],
      providers: [
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            items: ITEMS,
            inInvoice: new Map([[1, 2]]),
            stockOf: { organizationId: 1, warehouseId: 4 },
            ...data,
          },
        },
        { provide: MatDialogRef, useValue: { close } },
        { provide: StockApi, useValue: { availability } },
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

  function type(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function inputs(row: HTMLTableRowElement): HTMLInputElement[] {
    return Array.from(row.querySelectorAll('input'));
  }

  function addButton(fixture: ComponentFixture<ItemPickerDialog>): HTMLButtonElement {
    return Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).at(
      -1,
    ) as HTMLButtonElement;
  }

  it('asks for the stock of the invoice warehouse only', () => {
    render();

    expect(availability).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 1, warehouseId: 4, itemId: null }),
    );
  });

  it('shows free stock, what is on hand and what the invoice already holds', () => {
    const fixture = render();
    const [laptop, monitor, setup] = rows(fixture).map((row) => row.textContent ?? '');

    expect(laptop).toContain('7');
    expect(laptop).toContain('10');
    expect(laptop).toContain('2');
    // The monitor is stocked in another warehouse only.
    expect(monitor).toContain('0');
    expect(setup).toMatch(/service|послуга/);
  });

  it('filters by text and by free stock', () => {
    const fixture = render();
    const search = fixture.nativeElement.querySelector('.picker__search input') as HTMLInputElement;

    type(search, 'lap');
    fixture.detectChanges();
    expect(rows(fixture)).toHaveLength(1);

    type(search, '');
    fixture.nativeElement.querySelector('mat-slide-toggle button').click();
    fixture.detectChanges();
    expect(rows(fixture).map((row) => row.textContent)).toEqual([
      expect.stringContaining('LAPTOP-14'),
      expect.stringContaining('SETUP'),
    ]);

    type(search, 'zzz');
    fixture.detectChanges();
    expect(rows(fixture)[0].textContent).toMatch(/Nothing found|Нічого не знайдено/);
  });

  it('warns when the invoice would take more than is free', () => {
    const fixture = render();
    const [quantity] = inputs(rows(fixture)[0]);

    type(quantity, '6');
    fixture.detectChanges();

    expect(rows(fixture)[0].querySelector('.picker__warning')?.textContent).toContain('1');
  });

  it('closes with the picked items, quantities and prices', () => {
    const fixture = render();
    const [laptop, , setup] = rows(fixture);

    expect(addButton(fixture).disabled).toBe(true);
    type(inputs(laptop)[0], '2');
    type(inputs(laptop)[1], '899,90');
    (setup.querySelector('button') as HTMLButtonElement).click();
    (setup.querySelector('button') as HTMLButtonElement).click();
    type(inputs(rows(fixture)[1])[0], 'abc');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toMatch(/2 items picked|Обрано 2 позиції/);
    addButton(fixture).click();

    expect(close).toHaveBeenCalledWith([
      { itemId: 1, quantity: 2, unitPriceNet: 899.9 },
      { itemId: 3, quantity: 2, unitPriceNet: null },
    ]);
  });

  it('hides stock without a warehouse and does not ask for it', () => {
    const fixture = render({ stockOf: null });

    expect(availability).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('mat-slide-toggle')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('th')).toHaveLength(3);
  });

  it('reports a failed stock request and still lets the user pick', () => {
    const fixture = render(
      {},
      throwError(() => new Error('down')),
    );

    expect(report).toHaveBeenCalled();
    expect(rows(fixture)).toHaveLength(3);
  });
});
