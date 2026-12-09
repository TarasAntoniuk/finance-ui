import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Notifier } from '../../core/errors/notifier';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { INVOICE_KIND, Invoice, InvoiceKind, MAX_INVOICE_LINES } from './invoice';
import { InvoiceEditor } from './invoice-editor';
import { PurchaseOrdersApi } from '../purchase-orders/purchase-orders.api';
import { PURCHASE_INVOICES, SALES_INVOICES } from './invoice-kinds';
import { InvoicesApi } from './invoices.api';

const DRAFT: Invoice = {
  id: 5,
  organizationId: 1,
  counterpartyId: 7,
  counterpartyName: 'Acme',
  contractId: 3,
  contractNumber: 'MAIN',
  number: 'A-1',
  issueDate: '2026-12-01',
  currencyCode: 'EUR',
  status: 'DRAFT',
  totalNet: 100,
  totalVat: 20,
  totalGross: 120,
  vatBreakdown: [{ category: 'S', rate: 20, taxableAmount: 100, vatAmount: 20 }],
  lines: [
    {
      lineNumber: 1,
      itemId: 3,
      itemCode: 'CONS-H',
      itemName: 'Consulting',
      quantity: 1,
      unitCode: 'HUR',
      unitPriceNet: 100,
      lineNet: 100,
      vatCategory: 'S',
      vatRate: 20,
    },
  ],
};

interface Editor {
  form: InvoiceEditor['form'];
  save(): Promise<void>;
  chooseItem(line: unknown, itemId: number): void;
  addLine(): void;
  pickItems(): Promise<void>;
  totals(): { totalGross: number };
  showsServerTotals(): boolean;
  readOnly(): boolean;
  contracts(): readonly { value: number | string; label: string }[];
  warehouses(): readonly { id: number; name?: string }[];
}

const MAIN_CONTRACT = {
  id: 3,
  organizationId: 1,
  counterpartyId: 7,
  number: 'MAIN',
  contractDate: '2026-01-10',
  isActive: true,
};

const WAREHOUSES = [
  { id: 1, organizationId: 1, code: 'MAIN', name: 'Main warehouse' },
  { id: 2, organizationId: 2, code: 'NORTH', name: 'North warehouse' },
];

const ORDER = {
  id: 9,
  organizationId: 1,
  supplierId: 7,
  contractId: 3,
  contractNumber: 'MAIN',
  currencyId: 2,
  currencyCode: 'EUR',
  warehouseId: 1,
  status: 'CONFIRMED' as const,
  lines: [
    {
      id: 41,
      itemId: 4,
      quantity: 5,
      remainingQuantity: 3,
      unitCode: 'H87',
      unitPriceNet: 120,
      vatCategory: 'S' as const,
      vatRate: 20,
    },
    { id: 42, itemId: 3, quantity: 2, remainingQuantity: 0, unitPriceNet: 50 },
  ],
};

describe('InvoiceEditor', () => {
  const api = { get: vi.fn(), create: vi.fn(), update: vi.fn() };
  const ordersApi = { get: vi.fn() };
  const contracts = vi.fn();
  const notifier = { success: vi.fn(), error: vi.fn() };
  const dialog = { open: vi.fn() };

  async function render(
    options: {
      id?: string;
      admin?: boolean;
      invoice?: Invoice;
      kind?: InvoiceKind;
      contracts?: readonly object[];
      fromOrder?: string;
      order?: Observable<unknown>;
    } = {},
  ): Promise<ComponentFixture<InvoiceEditor>> {
    vi.clearAllMocks();
    ordersApi.get.mockReturnValue(options.order ?? of(ORDER));
    api.get.mockReturnValue(of(options.invoice ?? DRAFT));
    contracts.mockReturnValue(of(options.contracts ?? [MAIN_CONTRACT]));
    TestBed.configureTestingModule({
      imports: [InvoiceEditor],
      providers: [
        provideRouter([]),
        { provide: INVOICE_KIND, useValue: options.kind ?? PURCHASE_INVOICES },
        { provide: InvoicesApi, useValue: api },
        { provide: PurchaseOrdersApi, useValue: ordersApi },
        { provide: Notifier, useValue: notifier },
        { provide: MatDialog, useValue: dialog },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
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
            counterparties: () =>
              of([
                { id: 7, name: 'Acme', type: 'BOTH' },
                { id: 8, name: 'Globex', type: 'CUSTOMER' },
              ]),
            currencies: () => of([{ id: 2, code: 'EUR', name: 'Euro' }]),
            organizations: () => of([{ id: 1, name: 'Bronya LLC' }]),
            contracts,
            warehouses: () => of(WAREHOUSES),
            items: () =>
              of([
                {
                  id: 3,
                  code: 'CONS-H',
                  name: 'Consulting',
                  type: 'SERVICE',
                  unitCode: 'HUR',
                  vatCategory: 'S',
                  vatRate: 20,
                },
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
    const fixture = TestBed.createComponent(InvoiceEditor);
    if (options.id) {
      fixture.componentRef.setInput('id', options.id);
    }
    if (options.fromOrder) {
      fixture.componentRef.setInput('fromOrder', options.fromOrder);
    }
    await fixture.whenStable();
    return fixture;
  }

  const editor = (fixture: ComponentFixture<InvoiceEditor>) =>
    fixture.componentInstance as unknown as Editor;
  const text = (fixture: ComponentFixture<InvoiceEditor>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  async function fillHeader(fixture: ComponentFixture<InvoiceEditor>): Promise<void> {
    editor(fixture).form.patchValue({
      counterpartyId: 7,
      number: ' INV-9 ',
      issueDate: '2026-12-02',
      currencyId: 2,
    });
    await fixture.whenStable();
  }

  it('fills a new purchase invoice with what a confirmed order still expects', async () => {
    const fixture = await render({ fromOrder: '9' });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(ordersApi.get).toHaveBeenCalledWith(9);
    expect(editor(fixture).form.getRawValue()).toEqual(
      expect.objectContaining({ counterpartyId: 7, contractId: 3, currencyId: 2, warehouseId: 1 }),
    );
    expect(editor(fixture).form.controls.lines.getRawValue()).toEqual([
      expect.objectContaining({
        itemId: 4,
        quantity: 3,
        unitPriceNet: 120,
        purchaseOrderLineId: 41,
        purchaseOrderId: 9,
      }),
    ]);
    expect(text(fixture)).toMatch(/Order #9|Замовлення № 9/);

    api.create.mockReturnValue(of({ id: 12 }));
    editor(fixture).form.patchValue({ number: 'INV-9', issueDate: '2026-12-20' });
    await editor(fixture).save();
    expect(api.create.mock.calls[0][1].lines[0].purchaseOrderLineId).toBe(41);
  });

  it('keeps a blank invoice when the order cannot be loaded', async () => {
    const fixture = await render({
      fromOrder: '9',
      order: throwError(() => new Error('down')),
    });

    expect(editor(fixture).form.getRawValue().counterpartyId).toBeNull();
  });

  it('ignores the order of an invoice that already exists', async () => {
    await render({ id: '5', fromOrder: '9' });

    expect(ordersApi.get).not.toHaveBeenCalled();
  });

  it('starts a new invoice with one line', async () => {
    const fixture = await render();

    expect(editor(fixture).form.controls.lines.length).toBe(1);
    expect(text(fixture)).toContain('New purchase invoice');
  });

  it('fills unit and VAT when an item is picked', async () => {
    const fixture = await render();
    const line = editor(fixture).form.controls.lines.at(0);

    line.controls.itemId.setValue(3);
    editor(fixture).chooseItem(line, 3);

    expect(line.getRawValue()).toMatchObject({ unitCode: 'HUR', vatCategory: 'S', vatRate: 20 });
  });

  it('previews totals while typing', async () => {
    const fixture = await render();
    const line = editor(fixture).form.controls.lines.at(0);

    line.patchValue({
      itemId: 3,
      quantity: 2,
      unitPriceNet: 10.005,
      vatCategory: 'S',
      vatRate: 20,
    });
    fixture.detectChanges();

    expect(editor(fixture).totals().totalGross).toBe(24.01);
    expect(text(fixture)).toContain('Preview');
  });

  it('creates a draft without an organization for users and opens it', async () => {
    const fixture = await render();
    api.create.mockReturnValue(of({ ...DRAFT, id: 9 }));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await fillHeader(fixture);
    editor(fixture).form.controls.lines.at(0).patchValue({ itemId: 3, unitPriceNet: 50 });

    await editor(fixture).save();

    expect(api.create).toHaveBeenCalledWith(
      PURCHASE_INVOICES,
      expect.objectContaining({
        organizationId: undefined,
        contractId: 3,
        number: 'INV-9',
        lines: [expect.objectContaining({ itemId: 3, quantity: 1, unitPriceNet: 50 })],
      }),
    );
    expect(navigate).toHaveBeenCalledWith(['/purchase-invoices', 9], { replaceUrl: true });
  });

  it('sends the buyer organization for admins', async () => {
    const fixture = await render({ admin: true });
    api.create.mockReturnValue(of({ ...DRAFT, id: 9 }));
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await fillHeader(fixture);
    editor(fixture).form.controls.lines.at(0).patchValue({ itemId: 3, unitPriceNet: 50 });

    await editor(fixture).save();

    expect(api.create).toHaveBeenCalledWith(
      PURCHASE_INVOICES,
      expect.objectContaining({ organizationId: 1 }),
    );
  });

  it("chooses the supplier's only contract and drops it when the supplier changes", async () => {
    const fixture = await render();
    await fillHeader(fixture);

    expect(contracts).toHaveBeenCalledWith(7, 'SUPPLIER');
    expect(editor(fixture).form.controls.contractId.value).toBe(3);

    editor(fixture).form.controls.counterpartyId.setValue(8);

    expect(editor(fixture).form.controls.contractId.value).toBeNull();
  });

  it('lets the user pick when the supplier has several contracts', async () => {
    const fixture = await render({
      contracts: [MAIN_CONTRACT, { ...MAIN_CONTRACT, id: 4, number: '2026/15' }],
    });
    await fillHeader(fixture);

    expect(editor(fixture).form.controls.contractId.value).toBeNull();
    expect(
      editor(fixture)
        .contracts()
        .map((option) => option.label),
    ).toEqual(['MAIN · 10.01.2026', '2026/15 · 10.01.2026']);
  });

  it('points to the contracts page when the supplier has none', async () => {
    const fixture = await render({ contracts: [] });
    await fillHeader(fixture);
    fixture.detectChanges();

    expect(text(fixture)).toContain('No active contract of this type');
  });

  it('needs a warehouse for goods lines and sends it', async () => {
    const fixture = await render();
    api.create.mockReturnValue(of({ ...DRAFT, id: 9 }));
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await fillHeader(fixture);
    editor(fixture).form.controls.lines.at(0).patchValue({ itemId: 4, unitPriceNet: 50 });

    await editor(fixture).save();
    expect(api.create).not.toHaveBeenCalled();
    expect(editor(fixture).form.controls.warehouseId.hasError('required')).toBe(true);

    editor(fixture).form.controls.warehouseId.setValue(1);
    await editor(fixture).save();
    expect(api.create).toHaveBeenCalledWith(
      PURCHASE_INVOICES,
      expect.objectContaining({ warehouseId: 1 }),
    );
  });

  it('saves service lines without a warehouse', async () => {
    const fixture = await render();
    await fillHeader(fixture);
    editor(fixture).form.controls.lines.at(0).patchValue({ itemId: 3 });

    expect(editor(fixture).form.controls.warehouseId.valid).toBe(true);
  });

  it("offers admins the chosen organization's warehouses and clears the choice with it", async () => {
    const fixture = await render({ admin: true });
    editor(fixture).form.controls.warehouseId.setValue(1);

    expect(
      editor(fixture)
        .warehouses()
        .map((warehouse) => warehouse.id),
    ).toEqual([1]);

    editor(fixture).form.controls.organizationId.setValue(2);

    expect(editor(fixture).form.controls.warehouseId.value).toBeNull();
    expect(
      editor(fixture)
        .warehouses()
        .map((warehouse) => warehouse.id),
    ).toEqual([2]);
  });

  it('keeps showing a deactivated warehouse the invoice uses', async () => {
    const fixture = await render({
      id: '5',
      invoice: { ...DRAFT, warehouseId: 9, warehouseName: 'Old depot' },
    });

    expect(editor(fixture).form.controls.warehouseId.value).toBe(9);
    expect(editor(fixture).warehouses()).toContainEqual({ id: 9, name: 'Old depot' });
  });

  it('warns that saving a reserved draft releases its goods', async () => {
    const fixture = await render({
      id: '5',
      kind: SALES_INVOICES,
      invoice: { ...DRAFT, warehouseId: 1, reserved: true },
    });
    fixture.detectChanges();

    expect(text(fixture)).toContain('Saving changes releases the reserved goods');
  });

  it('shows the cost of goods of a posted sale', async () => {
    const fixture = await render({
      id: '5',
      kind: SALES_INVOICES,
      invoice: { ...DRAFT, status: 'POSTED', costOfGoods: 61.5 },
    });
    fixture.detectChanges();

    expect(text(fixture)).toContain('Cost of goods');
    expect(text(fixture)).toContain('61.50');
  });

  it('does not save an invalid form', async () => {
    const fixture = await render();

    await editor(fixture).save();

    expect(api.create).not.toHaveBeenCalled();
  });

  it('loads a draft with the server totals and its currency', async () => {
    const fixture = await render({ id: '5' });
    fixture.detectChanges();

    expect(api.get).toHaveBeenCalledWith(PURCHASE_INVOICES, 5);
    expect(editor(fixture).form.getRawValue()).toMatchObject({
      counterpartyId: 7,
      contractId: 3,
      currencyId: 2,
    });
    expect(editor(fixture).showsServerTotals()).toBe(true);
    expect(text(fixture)).toContain('120.00 EUR');
    expect(text(fixture)).not.toContain('Preview');
  });

  it('switches to a preview once the loaded invoice is edited', async () => {
    const fixture = await render({ id: '5' });
    editor(fixture).form.controls.note.setValue('changed');
    editor(fixture).form.controls.note.markAsDirty();
    editor(fixture).form.controls.note.setValue('changed again');

    expect(editor(fixture).showsServerTotals()).toBe(false);
  });

  it('updates an existing draft in place', async () => {
    const fixture = await render({ id: '5' });
    api.update.mockReturnValue(of({ ...DRAFT, totalGross: 240 }));

    await editor(fixture).save();

    expect(api.update).toHaveBeenCalledWith(
      PURCHASE_INVOICES,
      5,
      expect.objectContaining({ currencyId: 2 }),
    );
    expect(editor(fixture).totals().totalGross).toBe(240);
    expect(notifier.success).toHaveBeenCalledWith('Invoice saved');
  });

  it('shows a posted invoice read-only', async () => {
    const fixture = await render({ id: '5', invoice: { ...DRAFT, status: 'POSTED' } });
    fixture.detectChanges();

    expect(editor(fixture).readOnly()).toBe(true);
    expect(editor(fixture).form.disabled).toBe(true);
    expect(text(fixture)).toContain('Only drafts can be changed');
    expect(text(fixture)).not.toContain('Save');
  });

  it('creates a sales draft for a customer without a number and with a customer contract', async () => {
    const fixture = await render({ kind: SALES_INVOICES });
    api.create.mockReturnValue(of({ ...DRAFT, id: 9, number: undefined }));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    editor(fixture).form.patchValue({ counterpartyId: 7, issueDate: '2026-12-02', currencyId: 2 });
    await fixture.whenStable();
    editor(fixture).form.controls.lines.at(0).patchValue({ itemId: 3, unitPriceNet: 50 });

    await editor(fixture).save();

    expect(contracts).toHaveBeenCalledWith(7, 'CUSTOMER');
    expect(api.create).toHaveBeenCalledWith(
      SALES_INVOICES,
      expect.objectContaining({ counterpartyId: 7, contractId: 3, number: undefined }),
    );
    expect(navigate).toHaveBeenCalledWith(['/sales-invoices', 9], { replaceUrl: true });
  });

  it('shows the sales number as assigned on posting and offers customers only', async () => {
    const fixture = await render({ kind: SALES_INVOICES });
    fixture.detectChanges();

    expect(text(fixture)).toContain('New sales invoice');
    expect(text(fixture)).toContain('Assigned on the first posting');
    expect(
      (fixture.componentInstance as unknown as { counterparties(): { name: string }[] })
        .counterparties()
        .map((counterparty) => counterparty.name),
    ).toEqual(['Acme', 'Globex']);
  });

  describe('item picker', () => {
    function picked(picks: unknown): void {
      dialog.open.mockReturnValue({ afterClosed: () => of(picks) });
    }

    it('shows the stock of the chosen warehouse for sales and adds the picks', async () => {
      const fixture = await render({ kind: SALES_INVOICES, admin: true });
      editor(fixture).form.patchValue({ organizationId: 1 });
      editor(fixture).form.patchValue({ warehouseId: 1 });
      picked([
        { itemId: 4, quantity: 3, unitPriceNet: 120 },
        { itemId: 3, quantity: 1, unitPriceNet: null },
      ]);

      await editor(fixture).pickItems();

      expect(dialog.open.mock.calls[0][1].data).toEqual(
        expect.objectContaining({ stockOf: { organizationId: 1, warehouseId: 1 } }),
      );
      expect(editor(fixture).form.controls.lines.getRawValue()).toEqual([
        expect.objectContaining({ itemId: 4, quantity: 3, unitPriceNet: 120, unitCode: 'H87' }),
        expect.objectContaining({ itemId: 3, quantity: 1, unitCode: 'HUR' }),
      ]);
    });

    it('shows no stock for sales without a warehouse', async () => {
      const fixture = await render({ kind: SALES_INVOICES });
      picked(undefined);

      await editor(fixture).pickItems();

      expect(dialog.open.mock.calls[0][1].data.stockOf).toBeNull();
    });

    it('shows no stock for purchases and changes nothing when nothing is picked', async () => {
      const fixture = await render({ kind: PURCHASE_INVOICES });
      editor(fixture).form.patchValue({ warehouseId: 1 });
      picked([]);

      await editor(fixture).pickItems();

      expect(dialog.open.mock.calls[0][1].data.stockOf).toBeNull();
      expect(editor(fixture).form.controls.lines.dirty).toBe(false);
    });

    it('passes what the invoice already holds', async () => {
      const fixture = await render({ id: '5' });
      picked(undefined);

      await editor(fixture).pickItems();

      expect([...dialog.open.mock.calls[0][1].data.inDocument]).toEqual([[3, 1]]);
    });

    it('says how many picks did not fit the line limit', async () => {
      const fixture = await render();
      picked(
        Array.from({ length: MAX_INVOICE_LINES + 1 }, (_, index) => ({
          itemId: index + 1000,
          quantity: 1,
          unitPriceNet: 1,
        })),
      );

      await editor(fixture).pickItems();

      expect(notifier.error).toHaveBeenCalled();
    });
  });
});
