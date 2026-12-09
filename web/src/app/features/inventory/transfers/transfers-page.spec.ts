import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { TransferAction, TransfersPage, transferActions } from './transfers-page';
import { StockTransferSummary, TransfersApi } from './transfers.api';

const DRAFT: StockTransferSummary = {
  id: 7,
  sourceWarehouseName: 'Main warehouse',
  targetWarehouseName: 'North warehouse',
  transferDate: '2026-05-10',
  note: 'Shelf A',
  status: 'DRAFT',
};

interface Page {
  perform(action: TransferAction, transfer: StockTransferSummary): Promise<void>;
  filterByWarehouse(id: number | null): void;
  filterByStatus(status: string | undefined): void;
  changePage(event: { pageIndex: number; pageSize: number }): void;
  open(transfer: StockTransferSummary): void;
  create(): void;
}

describe('transferActions', () => {
  const writer = { canWrite: true, isAdmin: false };

  it('lets writers edit and post drafts and unpost, and only admins delete', () => {
    expect(transferActions({ status: 'DRAFT' }, writer)).toEqual(['edit', 'post']);
    expect(transferActions({ status: 'DRAFT' }, { canWrite: true, isAdmin: true })).toEqual([
      'edit',
      'post',
      'delete',
    ]);
    expect(transferActions({ status: 'POSTED' }, writer)).toEqual(['unpost']);
    expect(transferActions({ status: 'CANCELLED' }, writer)).toEqual([]);
    expect(transferActions({ status: 'DRAFT' }, { canWrite: false, isAdmin: false })).toEqual([]);
  });
});

describe('TransfersPage', () => {
  const api = {
    list: vi.fn(),
    post: vi.fn(),
    unpost: vi.fn(),
    delete: vi.fn(),
  };
  const actions = { run: vi.fn(), report: vi.fn() };
  const confirmation = { ask: vi.fn() };

  function render(): ComponentFixture<TransfersPage> {
    vi.clearAllMocks();
    api.list.mockReturnValue(
      of({
        content: [DRAFT],
        metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: 1 },
      }),
    );
    actions.run.mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [TransfersPage],
      providers: [
        provideRouter([]),
        { provide: TransfersApi, useValue: api },
        { provide: ActionRunner, useValue: actions },
        { provide: Confirmation, useValue: confirmation },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        {
          provide: ReferenceDataApi,
          useValue: { warehouses: () => of([{ id: 1, code: 'MAIN', name: 'Main warehouse' }]) },
        },
        {
          provide: AuthService,
          useValue: { canWrite: signal(true), isAdmin: signal(true) },
        },
      ],
    });
    const fixture = TestBed.createComponent(TransfersPage);
    fixture.detectChanges();
    return fixture;
  }

  const page = (fixture: ComponentFixture<TransfersPage>) =>
    fixture.componentInstance as unknown as Page;
  const text = (fixture: ComponentFixture<TransfersPage>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('lists transfers with their route, date and note', () => {
    const fixture = render();

    expect(text(fixture)).toMatch(/Transfer #7|Переміщення № 7/);
    expect(text(fixture)).toContain('Main warehouse → North warehouse');
    expect(text(fixture)).toContain('Shelf A');
  });

  it('filters by warehouse, status and page', () => {
    const fixture = render();

    page(fixture).filterByWarehouse(1);
    page(fixture).filterByStatus('POSTED');
    fixture.detectChanges();
    expect(api.list).toHaveBeenLastCalledWith(
      { page: 0, size: 20 },
      { status: 'POSTED', warehouseId: 1 },
    );

    page(fixture).filterByStatus(undefined);
    page(fixture).filterByWarehouse(null);
    page(fixture).changePage({ pageIndex: 2, pageSize: 10 });
    fixture.detectChanges();
    expect(api.list).toHaveBeenLastCalledWith(
      { page: 2, size: 10 },
      { status: undefined, warehouseId: undefined },
    );
  });

  it('opens the editor for a new or an existing transfer', async () => {
    const fixture = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    page(fixture).create();
    await page(fixture).perform('edit', DRAFT);

    expect(navigate).toHaveBeenCalledWith(['/inventory/transfers', 'new']);
    expect(navigate).toHaveBeenCalledWith(['/inventory/transfers', 7]);
  });

  it('posts, and unposts and deletes only after confirmation, then reloads', async () => {
    const fixture = render();
    api.post.mockReturnValue(of({}));
    api.unpost.mockReturnValue(of({}));
    api.delete.mockReturnValue(of(undefined));

    await page(fixture).perform('post', DRAFT);
    fixture.detectChanges();
    expect(api.list).toHaveBeenCalledTimes(2);
    confirmation.ask.mockResolvedValueOnce(false);
    await page(fixture).perform('unpost', DRAFT);
    confirmation.ask.mockResolvedValueOnce(true);
    await page(fixture).perform('unpost', DRAFT);
    confirmation.ask.mockResolvedValueOnce(true);
    await page(fixture).perform('delete', DRAFT);
    fixture.detectChanges();

    expect(api.post).toHaveBeenCalledWith(7);
    expect(api.unpost).toHaveBeenCalledTimes(1);
    expect(api.delete).toHaveBeenCalledWith(7);
    expect(actions.run).toHaveBeenCalledTimes(3);
    expect(api.list).toHaveBeenCalledTimes(3);
  });

  it('reports a failed load and shows an empty list', () => {
    vi.clearAllMocks();
    const fixture = render();
    api.list.mockReturnValue(throwError(() => new Error('down')));

    page(fixture).filterByWarehouse(1);
    fixture.detectChanges();

    expect(actions.report).toHaveBeenCalled();
  });
});
