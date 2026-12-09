import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Notifier } from '../../core/errors/notifier';
import { Viewport } from '../../core/layout/viewport';
import { Confirmation } from '../../shared/ui/confirm-dialog/confirmation';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { PurchaseOrderEditor } from './purchase-order-editor';
import { MAX_ORDER_LINES } from './purchase-order-lines';
import { PurchaseOrder, PurchaseOrdersApi } from './purchase-orders.api';

const DRAFT: PurchaseOrder = {
  id: 9,
  organizationId: 1,
  supplierId: 7,
  supplierName: 'Acme',
  contractId: 3,
  contractNumber: 'MAIN',
  currencyId: 2,
  currencyCode: 'EUR',
  warehouseId: 1,
  warehouseCode: 'MAIN',
  warehouseName: 'Main warehouse',
  orderDate: '2026-12-01',
  deliveryDate: '2026-12-20',
  status: 'DRAFT',
  totalNet: 600,
  totalVat: 120,
  totalGross: 720,
  lines: [
    {
      id: 41,
      itemId: 4,
      itemCode: 'CHAIR',
      itemName: 'Office chair',
      goods: true,
      quantity: 5,
      unitCode: 'H87',
      unitPriceNet: 120,
      vatCategory: 'S',
      vatRate: 20,
      expectedWarehouseId: 1,
      receivedQuantity: 0,
      remainingQuantity: 5,
    },
  ],
};

const CONFIRMED: PurchaseOrder = {
  ...DRAFT,
  status: 'CONFIRMED',
  lines: [{ ...DRAFT.lines![0], receivedQuantity: 2, remainingQuantity: 3 }],
};

const SPLIT: PurchaseOrder = {
  ...DRAFT,
  lines: [
    {
      ...DRAFT.lines![0],
      deliveryDate: '2026-12-28',
      warehouseId: 5,
      expectedWarehouseId: 5,
      expectedWarehouseCode: 'OLD',
      expectedWarehouseName: 'Closed warehouse',
    },
  ],
};

interface Editor {
  form: PurchaseOrderEditor['form'];
  save(): Promise<void>;
  confirm(): Promise<void>;
  unconfirm(): Promise<void>;
  close(): Promise<void>;
  reopen(): Promise<void>;
  receive(): void;
  pickItems(): Promise<void>;
  addLine(): void;
  removeLine(index: number): void;
  splitSchedule(split: boolean): void;
  chooseItem(line: unknown, itemId: number): void;
  receivedOf(index: number): string;
  unitOf(index: number): string;
  lineNet(index: number): string;
  perLine(): boolean;
  readOnly(): boolean;
  warehouses(): readonly { id: number }[];
  items(): readonly { id: number }[];
  totals(): { totalGross: number };
}

describe('PurchaseOrderEditor', () => {
  const api = {
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    confirm: vi.fn(),
    unconfirm: vi.fn(),
    close: vi.fn(),
    reopen: vi.fn(),
  };
  const notifier = { success: vi.fn(), error: vi.fn() };
  const dialog = { open: vi.fn() };
  const confirmation = { ask: vi.fn() };
  const report = vi.fn();

  async function render(
    options: { id?: string; admin?: boolean; order?: PurchaseOrder; canWrite?: boolean } = {},
  ): Promise<ComponentFixture<PurchaseOrderEditor>> {
    vi.clearAllMocks();
    api.get.mockReturnValue(of(options.order ?? DRAFT));
    TestBed.configureTestingModule({
      imports: [PurchaseOrderEditor],
      providers: [
        provideRouter([]),
        { provide: PurchaseOrdersApi, useValue: api },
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
            canWrite: signal(options.canWrite ?? true),
          },
        },
        {
          provide: ReferenceDataApi,
          useValue: {
            counterparties: () =>
              of([
                { id: 7, name: 'Acme', type: 'SUPPLIER' },
                { id: 8, name: 'Globex', type: 'CUSTOMER' },
              ]),
            currencies: () => of([{ id: 2, code: 'EUR' }]),
            organizations: () => of([{ id: 1, name: 'Bronya LLC' }]),
            contracts: () =>
              of([{ id: 3, organizationId: 1, counterpartyId: 7, number: 'MAIN', isActive: true }]),
            warehouses: () =>
              of([
                { id: 1, organizationId: 1, code: 'MAIN', name: 'Main warehouse' },
                { id: 2, organizationId: 2, code: 'FOREIGN', name: 'Foreign warehouse' },
              ]),
            items: () =>
              of([
                {
                  id: 4,
                  code: 'CHAIR',
                  name: 'Office chair',
                  type: 'GOODS',
                  unitCode: 'H87',
                  vatCategory: 'S',
                  vatRate: 20,
                },
              ]),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(PurchaseOrderEditor);
    if (options.id) {
      fixture.componentRef.setInput('id', options.id);
    }
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  const editor = (fixture: ComponentFixture<PurchaseOrderEditor>) =>
    fixture.componentInstance as unknown as Editor;

  function fill(fixture: ComponentFixture<PurchaseOrderEditor>): void {
    editor(fixture).form.patchValue({
      supplierId: 7,
      currencyId: 2,
      orderDate: '2026-12-01',
      deliveryDate: '2026-12-20',
      warehouseId: 1,
      note: ' ',
    });
    editor(fixture).form.patchValue({ contractId: 3 });
    const line = editor(fixture).form.controls.lines.at(0);
    line.patchValue({ itemId: 4, quantity: 2, unitPriceNet: 100 });
    editor(fixture).chooseItem(line, 4);
  }

  it('creates a draft whose lines take the order date and warehouse', async () => {
    const fixture = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    api.create.mockReturnValue(of({ ...DRAFT, id: 11 }));
    fill(fixture);

    await editor(fixture).save();

    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({
        supplierId: 7,
        contractId: 3,
        currencyId: 2,
        deliveryDate: '2026-12-20',
        warehouseId: 1,
        note: undefined,
        lines: [
          expect.objectContaining({
            itemId: 4,
            quantity: 2,
            unitPriceNet: 100,
            deliveryDate: undefined,
            warehouseId: undefined,
          }),
        ],
      }),
    );
    expect(navigate).toHaveBeenCalledWith(['/purchase-orders', 11], { replaceUrl: true });
    expect(editor(fixture).unitOf(0)).toBe('H87');
    expect(editor(fixture).totals().totalGross).toBe(240);
  });

  it('splits date and warehouse per line, starting from the order', async () => {
    const fixture = await render();
    api.create.mockReturnValue(of(DRAFT));
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fill(fixture);

    editor(fixture).splitSchedule(true);
    editor(fixture).addLine();
    editor(fixture).form.controls.lines.at(1).patchValue({
      itemId: 4,
      quantity: 1,
      unitPriceNet: 90,
      deliveryDate: '2026-12-28',
    });
    await editor(fixture).save();

    const lines = api.create.mock.calls[0][0].lines;
    expect(lines[0]).toEqual(
      expect.objectContaining({ deliveryDate: '2026-12-20', warehouseId: 1 }),
    );
    expect(lines[1]).toEqual(
      expect.objectContaining({ deliveryDate: '2026-12-28', warehouseId: 1 }),
    );

    editor(fixture).splitSchedule(false);
    expect(editor(fixture).perLine()).toBe(false);
  });

  it('shows the split of a saved order and keeps a warehouse it no longer lists', async () => {
    const fixture = await render({ id: '9', order: SPLIT });

    expect(editor(fixture).perLine()).toBe(true);
    expect(
      editor(fixture)
        .warehouses()
        .map((warehouse) => warehouse.id),
    ).toEqual([1, 2, 5]);
  });

  it('does not save an invalid order', async () => {
    const fixture = await render();

    await editor(fixture).save();

    expect(api.create).not.toHaveBeenCalled();
  });

  it('reports a refused save', async () => {
    const fixture = await render({ id: '9' });
    api.update.mockReturnValue(throwError(() => ({ error: { message: 'Contract is inactive' } })));
    editor(fixture).form.markAsDirty();

    await editor(fixture).confirm();

    expect(notifier.error).toHaveBeenCalled();
    expect(api.confirm).not.toHaveBeenCalled();
  });

  it('saves pending changes before confirming, then shows the order read-only', async () => {
    const fixture = await render({ id: '9' });
    api.update.mockReturnValue(of(DRAFT));
    api.confirm.mockReturnValue(of(CONFIRMED));
    editor(fixture).form.controls.note.setValue('Rush');
    editor(fixture).form.markAsDirty();

    await editor(fixture).confirm();

    expect(api.update).toHaveBeenCalledWith(9, expect.objectContaining({ note: 'Rush' }));
    expect(api.confirm).toHaveBeenCalledWith(9);
    expect(editor(fixture).readOnly()).toBe(true);
    expect(editor(fixture).form.disabled).toBe(true);
    expect(editor(fixture).receivedOf(0)).toMatch(/2 of 5 received|отримано 2 з 5/);
  });

  it('confirms a saved draft without saving it again', async () => {
    const fixture = await render({ id: '9' });
    api.confirm.mockReturnValue(of(CONFIRMED));

    await editor(fixture).confirm();

    expect(api.update).not.toHaveBeenCalled();
    expect(notifier.success).toHaveBeenCalled();
  });

  it('returns to draft, closes after confirmation and reopens', async () => {
    const fixture = await render({ id: '9', order: CONFIRMED });
    api.unconfirm.mockReturnValue(of(DRAFT));
    api.close.mockReturnValue(of({ ...CONFIRMED, status: 'CLOSED' }));
    api.reopen.mockReturnValue(of(CONFIRMED));

    confirmation.ask.mockResolvedValueOnce(false);
    await editor(fixture).close();
    expect(api.close).not.toHaveBeenCalled();
    confirmation.ask.mockResolvedValueOnce(true);
    await editor(fixture).close();
    await editor(fixture).reopen();
    await editor(fixture).unconfirm();

    expect(api.close).toHaveBeenCalledWith(9);
    expect(api.reopen).toHaveBeenCalledWith(9);
    expect(api.unconfirm).toHaveBeenCalledWith(9);
    expect(editor(fixture).readOnly()).toBe(false);
  });

  it('opens a purchase invoice for what is left to receive', async () => {
    const fixture = await render({ id: '9', order: CONFIRMED });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    editor(fixture).receive();

    expect(navigate).toHaveBeenCalledWith(['/purchase-invoices', 'new'], {
      queryParams: { fromOrder: 9 },
    });
  });

  it('does nothing with the status of a new order', async () => {
    const fixture = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await editor(fixture).confirm();
    await editor(fixture).unconfirm();
    await editor(fixture).close();
    await editor(fixture).reopen();
    editor(fixture).receive();

    expect(navigate).not.toHaveBeenCalled();
    expect(confirmation.ask).not.toHaveBeenCalled();
  });

  it('reports an order that cannot be loaded', async () => {
    vi.clearAllMocks();
    api.get.mockReturnValue(throwError(() => new Error('down')));
    const fixture = await render({ id: '9' });
    api.get.mockReturnValue(throwError(() => new Error('down')));
    fixture.componentRef.setInput('id', '10');
    await fixture.whenStable();

    expect(report).toHaveBeenCalled();
  });

  it('opens the picker on the order warehouse and adds lines with the split schedule', async () => {
    const fixture = await render();
    fill(fixture);
    editor(fixture).splitSchedule(true);
    dialog.open.mockReturnValue({
      afterClosed: () => of([{ itemId: 4, lotId: null, quantity: 3, unitPriceNet: 80 }]),
    });

    await editor(fixture).pickItems();

    expect(dialog.open.mock.calls[0][1].data).toEqual(
      expect.objectContaining({ stockOf: { organizationId: 1, warehouseId: 1 }, withPrice: true }),
    );
    expect(editor(fixture).form.controls.lines.at(1).getRawValue()).toEqual(
      expect.objectContaining({
        itemId: 4,
        quantity: 3,
        deliveryDate: '2026-12-20',
        warehouseId: 1,
      }),
    );
  });

  it('shows no stock in the picker without a warehouse, and says what did not fit', async () => {
    const fixture = await render();
    dialog.open.mockReturnValue({
      afterClosed: () =>
        of(
          Array.from({ length: MAX_ORDER_LINES + 1 }, (_, index) => ({
            itemId: index + 100,
            lotId: null,
            quantity: 1,
            unitPriceNet: 1,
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

  it('adds and removes lines but keeps at least one', async () => {
    const fixture = await render();

    editor(fixture).removeLine(0);
    expect(editor(fixture).form.controls.lines.length).toBe(1);
    editor(fixture).addLine();
    editor(fixture).removeLine(1);
    expect(editor(fixture).form.controls.lines.length).toBe(1);
    expect(editor(fixture).receivedOf(0)).toBe('');
  });

  it('lets an administrator choose the organization, which resets the warehouses', async () => {
    const fixture = await render({ admin: true });
    editor(fixture).form.patchValue({ organizationId: 2 });

    expect(
      editor(fixture)
        .warehouses()
        .map((warehouse) => warehouse.id),
    ).toEqual([2]);
    editor(fixture).form.patchValue({ warehouseId: 2 });
    editor(fixture).form.patchValue({ organizationId: 1 });
    expect(editor(fixture).form.getRawValue().warehouseId).toBeNull();
  });

  it('shows a draft read-only to a reader', async () => {
    const fixture = await render({ id: '9', canWrite: false });

    expect(editor(fixture).form.disabled).toBe(true);
  });
});
