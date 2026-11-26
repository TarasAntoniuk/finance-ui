import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Viewport } from '../../../core/layout/viewport';
import { Column } from './column';
import { DataList } from './data-list';
import { RowActions } from './row-actions';

interface Row {
  readonly name: string;
  readonly amount: string;
  readonly status: string;
}

const COLUMNS: readonly Column<Row>[] = [
  { key: 'name', header: 'Name', value: (row) => row.name, role: 'title' },
  { key: 'amount', header: 'Amount', value: (row) => row.amount, role: 'trailing', align: 'end' },
  { key: 'status', header: 'Status', value: (row) => row.status, role: 'status' },
];

@Component({
  imports: [DataList, RowActions],
  template: `
    <app-data-list [items]="items()" [columns]="columns" (rowSelected)="selected = $event">
      <ng-template appRowActions let-row
        ><button class="action">{{ row.name }}</button></ng-template
      >
    </app-data-list>
  `,
})
class Host {
  readonly items = signal<readonly Row[]>([
    { name: 'Rent', amount: '10.00 EUR', status: 'POSTED' },
  ]);
  readonly columns = COLUMNS;
  selected: Row | null = null;
}

function render(isHandset: boolean) {
  TestBed.configureTestingModule({
    imports: [Host],
    providers: [{ provide: Viewport, useValue: { isHandset: signal(isHandset) } }],
  });
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  return { fixture, element: fixture.nativeElement as HTMLElement };
}

describe('DataList', () => {
  it('renders a table with a status badge and row actions on wide screens', () => {
    const { element } = render(false);

    expect(element.querySelectorAll('tr.data-list__row').length).toBe(1);
    expect(element.querySelector('app-status-badge')?.textContent).toContain('Posted');
    expect(element.querySelector('.action')?.textContent).toBe('Rent');
  });

  it('renders cards on phones', () => {
    const { element } = render(true);

    expect(element.querySelector('table')).toBeNull();
    expect(element.querySelector('.data-list__card-title')?.textContent).toBe('Rent');
    expect(element.querySelector('.data-list__card-trailing')?.textContent).toBe('10.00 EUR');
  });

  it('reports the selected row', () => {
    const { fixture, element } = render(true);

    element.querySelector<HTMLButtonElement>('.data-list__card-body')?.click();

    expect(fixture.componentInstance.selected?.name).toBe('Rent');
  });

  it('shows the empty message without rows', () => {
    const { fixture, element } = render(false);
    fixture.componentInstance.items.set([]);
    fixture.detectChanges();

    expect(element.querySelector('.data-list__empty')?.textContent).toContain('Nothing to show');
  });
});
