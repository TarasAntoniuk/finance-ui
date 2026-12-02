import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Notifier } from '../../core/errors/notifier';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { INVOICE_KIND, Invoice, InvoiceKind } from './invoice';
import { InvoiceEditor } from './invoice-editor';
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
  totals(): { totalGross: number };
  showsServerTotals(): boolean;
  readOnly(): boolean;
  contracts(): readonly { value: number | string; label: string }[];
}

const MAIN_CONTRACT = {
  id: 3,
  organizationId: 1,
  counterpartyId: 7,
  number: 'MAIN',
  contractDate: '2026-01-10',
  isActive: true,
};

describe('InvoiceEditor', () => {
  const api = { get: vi.fn(), create: vi.fn(), update: vi.fn() };
  const contracts = vi.fn();
  const notifier = { success: vi.fn(), error: vi.fn() };

  async function render(
    options: {
      id?: string;
      admin?: boolean;
      invoice?: Invoice;
      kind?: InvoiceKind;
      contracts?: readonly object[];
    } = {},
  ): Promise<ComponentFixture<InvoiceEditor>> {
    vi.clearAllMocks();
    api.get.mockReturnValue(of(options.invoice ?? DRAFT));
    contracts.mockReturnValue(of(options.contracts ?? [MAIN_CONTRACT]));
    TestBed.configureTestingModule({
      imports: [InvoiceEditor],
      providers: [
        provideRouter([]),
        { provide: INVOICE_KIND, useValue: options.kind ?? PURCHASE_INVOICES },
        { provide: InvoicesApi, useValue: api },
        { provide: Notifier, useValue: notifier },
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
            items: () =>
              of([
                {
                  id: 3,
                  code: 'CONS-H',
                  name: 'Consulting',
                  unitCode: 'HUR',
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
});
