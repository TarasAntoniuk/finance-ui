import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Notifier } from '../../../core/errors/notifier';
import { Viewport } from '../../../core/layout/viewport';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { StockApi } from '../stock.api';
import { TransferEditor } from './transfer-editor';
import { MAX_TRANSFER_LINES } from './transfer-lines';
import { StockTransfer, TransfersApi } from './transfers.api';

const DRAFT: StockTransfer = {
  id: 7,
  organizationId: 1,
  sourceWarehouseId: 1,
  sourceWarehouseCode: 'MAIN',
  sourceWarehouseName: 'Main warehouse',
  targetWarehouseId: 2,
  targetWarehouseCode: 'NORTH',
  targetWarehouseName: 'North warehouse',
  transferDate: '2026-05-10',
  postingDateTime: '2026-05-10T00:00:00',
  status: 'DRAFT',
  lines: [
    {
      lineNumber: 1,
      itemId: 4,
      itemCode: 'LAPTOP',
      itemName: 'Laptop',
      unitCode: 'H87',
      lotId: 99,
      lotLabel: 'Old lot',
      quantity: 2,
    },
  ],
};

const POSTED: StockTransfer = {
  ...DRAFT,
  status: 'POSTED',
  totalCost: 2400,
  lines: [{ ...DRAFT.lines![0], cost: 2400 }],
};

const WAREHOUSES = [
  { id: 1, organizationId: 1, code: 'MAIN', name: 'Main warehouse' },
  { id: 2, organizationId: 1, code: 'NORTH', name: 'North warehouse' },
  { id: 3, organizationId: 2, code: 'FOREIGN', name: 'Foreign warehouse' },
];

const LOTS = {
  lines: [
    {
      item: { id: 4 },
      lot: { id: 12, label: 'Purchase invoice INV-2', receivedAt: '2026-05-06T00:00:00' },
      quantity: 5,
    },
    {
      item: { id: 4 },
      lot: { id: 11, label: 'Purchase invoice INV-1', receivedAt: '2026-05-04T00:00:00' },
      quantity: 3,
    },
    { item: { id: 5 }, lot: { id: 13, label: 'Cable lot' }, quantity: 10 },
  ],
};

interface Editor {
  form: TransferEditor['form'];
  save(): Promise<void>;
  post(): Promise<void>;
  unpost(): Promise<void>;
  pickItems(): Promise<void>;
  addLine(): void;
  removeLine(index: number): void;
  chooseItem(line: unknown): void;
  lotsFor(index: number): readonly { id: number; label: string }[];
  lotLabel(lot: { label: string; receivedAt?: string; quantity: number | null }): string;
  unitOf(index: number): string;
  lineCost(index: number): string | null;
  warehouses(): readonly { id: number }[];
  items(): readonly { id: number }[];
  readOnly(): boolean;
  sameWarehouse(): boolean;
  totalCost(): string | null;
}

describe('TransferEditor', () => {
  const api = { get: vi.fn(), create: vi.fn(), update: vi.fn(), post: vi.fn(), unpost: vi.fn() };
  const balances = vi.fn();
  const notifier = { success: vi.fn(), error: vi.fn() };
  const dialog = { open: vi.fn() };
  const confirmation = { ask: vi.fn() };
  const report = vi.fn();

  async function render(
    options: { id?: string; admin?: boolean; transfer?: StockTransfer } = {},
  ): Promise<ComponentFixture<TransferEditor>> {
    vi.clearAllMocks();
    api.get.mockReturnValue(of(options.transfer ?? DRAFT));
    balances.mockReturnValue(of(LOTS));
    TestBed.configureTestingModule({
      imports: [TransferEditor],
      providers: [
        provideRouter([]),
        { provide: TransfersApi, useValue: api },
        { provide: StockApi, useValue: { balances } },
        { provide: Notifier, useValue: notifier },
        { provide: MatDialog, useValue: dialog },
        { provide: Confirmation, useValue: confirmation },
        { provide: ActionRunner, useValue: { report } },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({ organizationId: 1 }),
            isAdmin: signal(options.admin ?? false),
            canWrite: signal(true),
          },
        },
        {
          provide: ReferenceDataApi,
          useValue: {
            organizations: () => of([{ id: 1, name: 'Bronya LLC' }]),
            warehouses: () => of(WAREHOUSES),
            items: () =>
              of([
                { id: 4, code: 'LAPTOP', name: 'Laptop', type: 'GOODS', unitCode: 'H87' },
                { id: 5, code: 'CABLE', name: 'Cable', type: 'GOODS', unitCode: 'MTR' },
                { id: 6, code: 'SETUP', name: 'Setup', type: 'SERVICE', unitCode: 'HUR' },
              ]),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(TransferEditor);
    if (options.id) {
      fixture.componentRef.setInput('id', options.id);
    }
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  const editor = (fixture: ComponentFixture<TransferEditor>) =>
    fixture.componentInstance as unknown as Editor;
  const text = (fixture: ComponentFixture<TransferEditor>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  function fill(fixture: ComponentFixture<TransferEditor>): void {
    editor(fixture).form.patchValue({
      sourceWarehouseId: 1,
      targetWarehouseId: 2,
      transferDate: '2026-05-10',
      note: '  ',
    });
    editor(fixture).form.controls.lines.at(0).setValue({ itemId: 4, lotId: 11, quantity: 2 });
  }

  it('offers only goods and the warehouses of the organization', async () => {
    const fixture = await render();

    expect(
      editor(fixture)
        .items()
        .map((item) => item.id),
    ).toEqual([4, 5]);
    expect(
      editor(fixture)
        .warehouses()
        .map((warehouse) => warehouse.id),
    ).toEqual([1, 2, 3]);
  });

  it('creates a draft with the chosen lot and opens it', async () => {
    const fixture = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    api.create.mockReturnValue(of({ ...DRAFT, id: 9 }));
    fill(fixture);

    await editor(fixture).save();

    expect(api.create).toHaveBeenCalledWith({
      organizationId: undefined,
      sourceWarehouseId: 1,
      targetWarehouseId: 2,
      transferDate: '2026-05-10',
      postingDateTime: undefined,
      note: undefined,
      lines: [{ itemId: 4, lotId: 11, quantity: 2 }],
    });
    expect(navigate).toHaveBeenCalledWith(['/inventory/transfers', 9], { replaceUrl: true });
  });

  it('refuses to save one warehouse as both source and target', async () => {
    const fixture = await render();
    fill(fixture);
    editor(fixture).form.patchValue({ targetWarehouseId: 1 });
    fixture.detectChanges();

    await editor(fixture).save();

    expect(editor(fixture).sameWarehouse()).toBe(true);
    expect(api.create).not.toHaveBeenCalled();
    expect(text(fixture)).toMatch(/other than the source|інший склад/);
  });

  it('offers the lots of the source warehouse for the line item, oldest first', async () => {
    const fixture = await render();
    editor(fixture).form.patchValue({ sourceWarehouseId: 1 });
    editor(fixture).form.controls.lines.at(0).patchValue({ itemId: 4 });
    await fixture.whenStable();

    expect(balances).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ warehouseId: 1, groupBy: ['WAREHOUSE', 'ITEM', 'LOT'] }),
    );
    expect(
      editor(fixture)
        .lotsFor(0)
        .map((lot) => lot.id),
    ).toEqual([11, 12]);
    expect(editor(fixture).unitOf(0)).toBe('H87');
    expect(
      editor(fixture).lotLabel({ label: 'INV-1', receivedAt: '2026-05-04T00:00:00', quantity: 3 }),
    ).toMatch(/INV-1 · .* · (3 left|залишок 3)/);
    expect(editor(fixture).lotsFor(1)).toEqual([]);
  });

  it('keeps the lot a saved line names even when nothing of it is left', async () => {
    const fixture = await render({ id: '7' });

    expect(
      editor(fixture)
        .lotsFor(0)
        .map((lot) => lot.id),
    ).toEqual([11, 12, 99]);
    expect(editor(fixture).lotLabel({ label: 'Old lot', quantity: null })).toBe('Old lot');
  });

  it('clears the lots of the lines when the source warehouse or the item changes', async () => {
    const fixture = await render({ id: '7' });
    const line = editor(fixture).form.controls.lines.at(0);

    editor(fixture).form.patchValue({ sourceWarehouseId: 2 });
    expect(line.getRawValue().lotId).toBeNull();

    line.patchValue({ lotId: 12 });
    editor(fixture).chooseItem(line);
    expect(line.getRawValue().lotId).toBeNull();
  });

  it('asks for nothing without a source warehouse', async () => {
    const fixture = await render();

    expect(balances).not.toHaveBeenCalled();
    expect(editor(fixture).lotsFor(0)).toEqual([]);
  });

  it('reports lots that cannot be loaded', async () => {
    const fixture = await render();
    balances.mockReturnValue(throwError(() => new Error('down')));
    editor(fixture).form.patchValue({ sourceWarehouseId: 2 });
    await fixture.whenStable();

    expect(report).toHaveBeenCalled();
  });

  it('opens the picker on the source warehouse with lots to pick and adds the picks', async () => {
    const fixture = await render();
    editor(fixture).form.patchValue({ sourceWarehouseId: 1 });
    dialog.open.mockReturnValue({
      afterClosed: () =>
        of([
          { itemId: 4, lotId: 12, quantity: 2, unitPriceNet: null },
          { itemId: 5, lotId: null, quantity: 10, unitPriceNet: null },
        ]),
    });

    await editor(fixture).pickItems();

    expect(dialog.open.mock.calls[0][1].data).toEqual(
      expect.objectContaining({
        stockOf: { organizationId: 1, warehouseId: 1 },
        lots: 'pick',
        withPrice: false,
      }),
    );
    expect(editor(fixture).form.controls.lines.getRawValue()).toEqual([
      { itemId: 4, lotId: 12, quantity: 2 },
      { itemId: 5, lotId: null, quantity: 10 },
    ]);
  });

  it('shows no stock in the picker without a source, and says what did not fit', async () => {
    const fixture = await render();
    dialog.open.mockReturnValue({
      afterClosed: () =>
        of(
          Array.from({ length: MAX_TRANSFER_LINES + 1 }, (_, index) => ({
            itemId: index + 100,
            lotId: null,
            quantity: 1,
            unitPriceNet: null,
          })),
        ),
    });

    await editor(fixture).pickItems();

    expect(dialog.open.mock.calls[0][1].data.stockOf).toBeNull();
    expect(notifier.error).toHaveBeenCalled();
  });

  it('changes nothing when the picker closes empty', async () => {
    const fixture = await render();
    dialog.open.mockReturnValue({ afterClosed: () => of(undefined) });

    await editor(fixture).pickItems();

    expect(editor(fixture).form.controls.lines.dirty).toBe(false);
  });

  it('saves pending changes before posting', async () => {
    const fixture = await render({ id: '7' });
    api.update.mockReturnValue(of(DRAFT));
    api.post.mockReturnValue(of(POSTED));
    editor(fixture).form.controls.note.setValue('Shelf A');
    editor(fixture).form.markAsDirty();

    await editor(fixture).post();
    fixture.detectChanges();

    expect(api.update).toHaveBeenCalledWith(7, expect.objectContaining({ note: 'Shelf A' }));
    expect(api.post).toHaveBeenCalledWith(7);
    expect(editor(fixture).readOnly()).toBe(true);
    expect(editor(fixture).lineCost(0)).toContain('2,400.00');
    expect(editor(fixture).totalCost()).toContain('2,400.00');
  });

  it('does not post when saving fails', async () => {
    const fixture = await render({ id: '7' });
    api.update.mockReturnValue(throwError(() => ({ error: { message: 'Lot is gone' } })));
    editor(fixture).form.markAsDirty();

    await editor(fixture).post();

    expect(api.post).not.toHaveBeenCalled();
  });

  it('reports a refused posting', async () => {
    const fixture = await render({ id: '7' });
    api.post.mockReturnValue(throwError(() => ({ error: { message: 'Not enough free stock' } })));

    await editor(fixture).post();

    expect(notifier.error).toHaveBeenCalled();
    expect(editor(fixture).readOnly()).toBe(false);
  });

  it('unposts a posted transfer only after confirmation', async () => {
    const fixture = await render({ id: '7', transfer: POSTED });
    api.unpost.mockReturnValue(of(DRAFT));

    expect(editor(fixture).readOnly()).toBe(true);
    expect(editor(fixture).form.disabled).toBe(true);
    confirmation.ask.mockResolvedValueOnce(false);
    await editor(fixture).unpost();
    expect(api.unpost).not.toHaveBeenCalled();

    confirmation.ask.mockResolvedValueOnce(true);
    await editor(fixture).unpost();
    expect(api.unpost).toHaveBeenCalledWith(7);
    expect(editor(fixture).readOnly()).toBe(false);
  });

  it('updates an existing draft', async () => {
    const fixture = await render({ id: '7' });
    api.update.mockReturnValue(of(DRAFT));
    editor(fixture).form.patchValue({ postingDateTime: '2026-05-10T15:30' });

    await editor(fixture).save();

    expect(api.update).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ postingDateTime: '2026-05-10T15:30:00' }),
    );
    expect(notifier.success).toHaveBeenCalled();
  });

  it('adds and removes lines but keeps at least one', async () => {
    const fixture = await render();

    editor(fixture).removeLine(0);
    expect(editor(fixture).form.controls.lines.length).toBe(1);
    editor(fixture).addLine();
    editor(fixture).removeLine(1);
    expect(editor(fixture).form.controls.lines.length).toBe(1);
  });

  it('lets an administrator choose the organization, which resets the warehouses', async () => {
    const fixture = await render({ admin: true });
    editor(fixture).form.patchValue({ organizationId: 2 });
    editor(fixture).form.patchValue({ sourceWarehouseId: 3 });
    expect(
      editor(fixture)
        .warehouses()
        .map((warehouse) => warehouse.id),
    ).toEqual([3]);

    editor(fixture).form.patchValue({ organizationId: 1 });
    expect(editor(fixture).form.getRawValue().sourceWarehouseId).toBeNull();
  });
});
