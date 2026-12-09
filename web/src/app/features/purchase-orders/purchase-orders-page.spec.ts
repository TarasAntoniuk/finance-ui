import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { Confirmation } from '../../shared/ui/confirm-dialog/confirmation';
import { OrderAction, PurchaseOrdersPage, orderActions } from './purchase-orders-page';
import { PurchaseOrderSummary, PurchaseOrdersApi } from './purchase-orders.api';

const CONFIRMED: PurchaseOrderSummary = {
  id: 7,
  supplierName: 'Acme',
  orderDate: '2026-12-01',
  deliveryDate: '2026-12-20',
  warehouseName: 'Main warehouse',
  status: 'CONFIRMED',
  totalGross: 1200,
  currencyCode: 'UAH',
};

interface Page {
  perform(action: OrderAction, order: PurchaseOrderSummary): Promise<void>;
  filterByStatus(status: string | undefined): void;
  changePage(event: { pageIndex: number; pageSize: number }): void;
  create(): void;
}

describe('orderActions', () => {
  const writer = { canWrite: true, isAdmin: false };

  it('offers what each status allows, and deleting drafts only to admins', () => {
    expect(orderActions({ status: 'DRAFT' }, writer)).toEqual(['edit', 'confirm']);
    expect(orderActions({ status: 'DRAFT' }, { canWrite: true, isAdmin: true })).toEqual([
      'edit',
      'confirm',
      'delete',
    ]);
    expect(orderActions({ status: 'CONFIRMED' }, writer)).toEqual(['receive', 'close']);
    expect(orderActions({ status: 'CLOSED' }, writer)).toEqual(['reopen']);
    expect(orderActions({ status: 'RECEIVED' }, writer)).toEqual([]);
    expect(orderActions({ status: 'DRAFT' }, { canWrite: false, isAdmin: true })).toEqual([]);
  });
});

describe('PurchaseOrdersPage', () => {
  const api = {
    list: vi.fn(),
    confirm: vi.fn(),
    close: vi.fn(),
    reopen: vi.fn(),
    delete: vi.fn(),
  };
  const actions = { run: vi.fn(), report: vi.fn() };
  const confirmation = { ask: vi.fn() };

  function render(): ComponentFixture<PurchaseOrdersPage> {
    vi.clearAllMocks();
    api.list.mockReturnValue(
      of({
        content: [CONFIRMED],
        metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: 1 },
      }),
    );
    actions.run.mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [PurchaseOrdersPage],
      providers: [
        provideRouter([]),
        { provide: PurchaseOrdersApi, useValue: api },
        { provide: ActionRunner, useValue: actions },
        { provide: Confirmation, useValue: confirmation },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        { provide: AuthService, useValue: { canWrite: signal(true), isAdmin: signal(true) } },
      ],
    });
    const fixture = TestBed.createComponent(PurchaseOrdersPage);
    fixture.detectChanges();
    return fixture;
  }

  const page = (fixture: ComponentFixture<PurchaseOrdersPage>) =>
    fixture.componentInstance as unknown as Page;

  it('lists orders with supplier, delivery date and total', () => {
    const fixture = render();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toMatch(/Order #7|Замовлення № 7/);
    expect(text).toContain('Acme');
    expect(text).toContain('Main warehouse');
  });

  it('filters by status and page', () => {
    const fixture = render();

    page(fixture).filterByStatus('CONFIRMED');
    fixture.detectChanges();
    expect(api.list).toHaveBeenLastCalledWith({ page: 0, size: 20 }, { status: 'CONFIRMED' });

    page(fixture).filterByStatus(undefined);
    page(fixture).changePage({ pageIndex: 1, pageSize: 10 });
    fixture.detectChanges();
    expect(api.list).toHaveBeenLastCalledWith({ page: 1, size: 10 }, { status: undefined });
  });

  it('opens the editor, and receives a confirmed order into a new purchase invoice', async () => {
    const fixture = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    page(fixture).create();
    await page(fixture).perform('edit', CONFIRMED);
    await page(fixture).perform('receive', CONFIRMED);

    expect(navigate).toHaveBeenCalledWith(['/purchase-orders', 'new']);
    expect(navigate).toHaveBeenCalledWith(['/purchase-orders', 7]);
    expect(navigate).toHaveBeenCalledWith(['/purchase-invoices', 'new'], {
      queryParams: { fromOrder: 7 },
    });
  });

  it('confirms and reopens, and closes and deletes only after confirmation', async () => {
    const fixture = render();
    api.confirm.mockReturnValue(of({}));
    api.reopen.mockReturnValue(of({}));
    api.close.mockReturnValue(of({}));
    api.delete.mockReturnValue(of(undefined));

    await page(fixture).perform('confirm', CONFIRMED);
    await page(fixture).perform('reopen', CONFIRMED);
    confirmation.ask.mockResolvedValueOnce(false);
    await page(fixture).perform('close', CONFIRMED);
    confirmation.ask.mockResolvedValueOnce(true);
    await page(fixture).perform('close', CONFIRMED);
    confirmation.ask.mockResolvedValueOnce(true);
    await page(fixture).perform('delete', CONFIRMED);
    fixture.detectChanges();

    expect(api.confirm).toHaveBeenCalledWith(7);
    expect(api.reopen).toHaveBeenCalledWith(7);
    expect(api.close).toHaveBeenCalledTimes(1);
    expect(api.delete).toHaveBeenCalledWith(7);
    expect(actions.run).toHaveBeenCalledTimes(4);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('reports a failed load', () => {
    const fixture = render();
    api.list.mockReturnValue(throwError(() => new Error('down')));

    page(fixture).filterByStatus('DRAFT');
    fixture.detectChanges();

    expect(actions.report).toHaveBeenCalled();
  });
});
