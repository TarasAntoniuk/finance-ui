import { signal } from '@angular/core';
import { FormArray } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { BankAccount } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { Notifier } from '../../../core/errors/notifier';
import { SettlementsApi } from '../../settlements/settlements.api';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { BankDocument } from './bank-document';
import { BankDocumentFormData, BankDocumentFormDialog } from './bank-document-form-dialog';
import { PAYMENTS, RECEIPTS } from './bank-document-kinds';
import { BankDocumentsApi } from './bank-documents.api';
import { allocationForm } from './payment-allocation-form';

const ACCOUNT: BankAccount = {
  id: 11,
  accountNumber: 'ES01',
  holderType: 'ORGANIZATION',
  holderId: 1,
  currency: { id: 2, code: 'EUR', name: 'Euro', numericCode: '978', minorUnit: 2 },
};

const CONTRACT = {
  id: 3,
  organizationId: 1,
  counterpartyId: 5,
  number: 'MAIN',
  contractDate: '2026-01-10',
  isActive: true,
};

type FormValue = Record<string, unknown>;

describe('BankDocumentFormDialog', () => {
  const api = { create: vi.fn(), update: vi.fn() };
  const dialogRef = { close: vi.fn() };
  const settlements = { openItems: vi.fn() };
  const contracts = vi.fn();

  function render(
    data: BankDocumentFormData = { kind: PAYMENTS },
  ): ComponentFixture<BankDocumentFormDialog> {
    vi.clearAllMocks();
    contracts.mockReturnValue(of([CONTRACT]));
    settlements.openItems.mockReturnValue(
      of([
        {
          documentType: 'PurchaseInvoice',
          documentId: 12,
          contractId: 3,
          openAmount: 400,
          dueDate: '2026-12-01',
        },
        { documentType: 'PurchaseInvoice', documentId: 13, contractId: 3, openAmount: 900 },
        { documentType: 'PurchaseInvoice', documentId: 14, contractId: 8, openAmount: 70 },
        { documentType: 'BankPayment', documentId: 4, contractId: 3, openAmount: -50 },
        { documentType: 'SalesInvoice', documentId: 21, contractId: 3, openAmount: 1200 },
      ]),
    );
    TestBed.configureTestingModule({
      imports: [BankDocumentFormDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: BankDocumentsApi, useValue: api },
        { provide: Notifier, useValue: { error: vi.fn() } },
        { provide: SettlementsApi, useValue: settlements },
        {
          provide: AuthService,
          useValue: { currentUser: signal({ organizationId: 1 }), isAdmin: signal(false) },
        },
        {
          provide: ReferenceDataApi,
          useValue: {
            organizations: () => of([{ id: 1, name: 'Bronya LLC' }]),
            counterparties: () => of([{ id: 5, name: 'Landlord' }]),
            currencies: () => of([ACCOUNT.currency]),
            bankAccounts: () => of([ACCOUNT]),
            contracts,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(BankDocumentFormDialog);
    fixture.detectChanges();
    return fixture;
  }

  function form(fixture: ComponentFixture<BankDocumentFormDialog>) {
    return (
      fixture.componentInstance as unknown as {
        form: {
          patchValue(v: FormValue): void;
          controls: Record<string, { value: unknown; setValue(v: unknown): void }>;
        };
      }
    ).form;
  }

  async function save(fixture: ComponentFixture<BankDocumentFormDialog>): Promise<void> {
    await (fixture.componentInstance as unknown as { save(): Promise<void> }).save();
  }

  it('defaults to the user organization and takes the currency from the account', () => {
    const fixture = render();

    expect(form(fixture).controls['organizationId'].value).toBe(1);
    form(fixture).controls['accountId'].setValue(11);

    expect(form(fixture).controls['currencyId'].value).toBe(2);
  });

  it('does not call the API while the form is invalid', async () => {
    const fixture = render();

    await save(fixture);

    expect(api.create).not.toHaveBeenCalled();
  });

  it('creates a payment with seconds added and empty texts dropped', async () => {
    const created = { id: 99 } as BankDocument;
    api.create.mockReturnValue(of(created));
    const fixture = render();
    form(fixture).patchValue({
      transactionDateTime: '2026-11-26T10:30',
      type: 'RENT',
      accountId: 11,
      counterpartyId: 5,
      amount: 1500,
      description: '  ',
      paymentPurpose: ' Office rent ',
    });

    await save(fixture);

    expect(api.create).toHaveBeenCalledWith(
      PAYMENTS,
      expect.objectContaining({
        transactionDateTime: '2026-11-26T10:30:00',
        type: 'RENT',
        organizationId: 1,
        currencyId: 2,
        amount: 1500,
        description: undefined,
        paymentPurpose: 'Office rent',
      }),
    );
    expect(dialogRef.close).toHaveBeenCalledWith(created);
  });

  it('updates an existing payment', async () => {
    const payment = {
      id: 7,
      status: 'DRAFT',
      type: 'RENT',
      transactionDateTime: '2026-11-10T10:00:00',
      amount: 1200,
      organization: { id: 1, name: 'Bronya LLC' },
      account: ACCOUNT,
      counterparty: { id: 5, name: 'Landlord', code: 'L', type: 'SUPPLIER' },
      currency: ACCOUNT.currency,
    } as BankDocument;
    api.update.mockReturnValue(of(payment));
    const fixture = render({ kind: PAYMENTS, document: payment });

    await save(fixture);

    expect(api.update).toHaveBeenCalledWith(
      PAYMENTS,
      7,
      expect.objectContaining({ transactionDateTime: '2026-11-10T10:00:00', amount: 1200 }),
    );
  });

  const text = (fixture: ComponentFixture<BankDocumentFormDialog>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  async function supplierPayment(fixture: ComponentFixture<BankDocumentFormDialog>) {
    form(fixture).patchValue({
      transactionDateTime: '2026-11-26T10:30',
      type: 'SUPPLIER_PAYMENT',
      accountId: 11,
      counterpartyId: 5,
      amount: 1000,
    });
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function allocations(fixture: ComponentFixture<BankDocumentFormDialog>) {
    return (
      fixture.componentInstance as unknown as {
        form: { controls: { allocations: FormArray } };
      }
    ).form.controls.allocations;
  }

  it('offers invoice allocations only for supplier and contractor payments', async () => {
    const fixture = render();
    form(fixture).patchValue({ type: 'RENT', counterpartyId: 5 });
    fixture.detectChanges();
    expect(text(fixture)).not.toContain('Invoices settled');

    await supplierPayment(fixture);

    expect(text(fixture)).toContain('Invoices settled');
    expect(text(fixture)).toContain('oldest due date first');
    expect(settlements.openItems).toHaveBeenLastCalledWith(5, null);
  });

  it('sends the chosen allocations with the payment', async () => {
    api.create.mockReturnValue(of({ id: 99 }));
    const fixture = render();
    await supplierPayment(fixture);
    allocations(fixture).push(allocationForm(12, 400, 400));

    await save(fixture);

    expect(api.create).toHaveBeenCalledWith(
      PAYMENTS,
      expect.objectContaining({ allocations: [{ invoiceId: 12, amount: 400 }] }),
    );
  });

  it('refuses allocations above the payment amount', async () => {
    const fixture = render();
    await supplierPayment(fixture);
    allocations(fixture).push(allocationForm(12, 400));
    allocations(fixture).push(allocationForm(13, 900));
    fixture.detectChanges();

    await save(fixture);

    expect(api.create).not.toHaveBeenCalled();
    expect(text(fixture)).toContain('more than the payment amount');
  });

  it('drops allocations when the counterparty changes', async () => {
    const fixture = render();
    await supplierPayment(fixture);
    allocations(fixture).push(allocationForm(12, 400));

    form(fixture).controls['counterpartyId'].setValue(6);

    expect(allocations(fixture).length).toBe(0);
  });

  it("asks for a contract on supplier payments and takes the supplier's only one", async () => {
    api.create.mockReturnValue(of({ id: 99 }));
    const fixture = render();
    form(fixture).patchValue({ type: 'RENT', counterpartyId: 5 });
    fixture.detectChanges();
    expect(text(fixture)).not.toContain('Contract');

    await supplierPayment(fixture);
    await save(fixture);

    expect(contracts).toHaveBeenCalledWith(5, 'SUPPLIER');
    expect(api.create).toHaveBeenCalledWith(PAYMENTS, expect.objectContaining({ contractId: 3 }));
  });

  it('offers only the unpaid invoices under the chosen contract', async () => {
    const fixture = render();
    await supplierPayment(fixture);

    const offered = (
      fixture.componentInstance as unknown as { openInvoices(): { documentId: number }[] }
    )
      .openInvoices()
      .map((invoice) => invoice.documentId);

    expect(offered).toEqual([12, 13]);
  });

  it('does not save a supplier payment without a contract', async () => {
    const fixture = render();
    contracts.mockReturnValue(of([]));
    await supplierPayment(fixture);

    await save(fixture);

    expect(api.create).not.toHaveBeenCalled();
    expect(text(fixture)).toContain('No active supplier contract with this counterparty');
  });

  it('settles sales invoices from a customer payment under a customer contract', async () => {
    api.create.mockReturnValue(of({ id: 99 }));
    const fixture = render({ kind: RECEIPTS });
    form(fixture).patchValue({
      transactionDateTime: '2026-11-26T10:30',
      type: 'CUSTOMER_PAYMENT',
      accountId: 11,
      counterpartyId: 5,
      amount: 1500,
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const offered = (
      fixture.componentInstance as unknown as { openInvoices(): { documentId: number }[] }
    )
      .openInvoices()
      .map((invoice) => invoice.documentId);
    allocations(fixture).push(allocationForm(21, 1200, 1200));
    await save(fixture);

    expect(contracts).toHaveBeenCalledWith(5, 'CUSTOMER');
    expect(offered).toEqual([21]);
    expect(text(fixture)).toContain('Invoices settled');
    expect(api.create).toHaveBeenCalledWith(
      RECEIPTS,
      expect.objectContaining({ contractId: 3, allocations: [{ invoiceId: 21, amount: 1200 }] }),
    );
  });

  it('refunds a customer advance under a customer contract, without allocations', async () => {
    api.create.mockReturnValue(of({ id: 99 }));
    const fixture = render();
    form(fixture).patchValue({
      transactionDateTime: '2026-11-26T10:30',
      type: 'CUSTOMER_REFUND',
      accountId: 11,
      counterpartyId: 5,
      amount: 200,
    });
    await fixture.whenStable();
    fixture.detectChanges();

    await save(fixture);

    expect(contracts).toHaveBeenCalledWith(5, 'CUSTOMER');
    expect(text(fixture)).not.toContain('Invoices settled');
    expect(api.create).toHaveBeenCalledWith(
      PAYMENTS,
      expect.objectContaining({ contractId: 3, allocations: undefined }),
    );
  });

  it('points to the contracts page with the customer side when a customer has none', async () => {
    const fixture = render({ kind: RECEIPTS });
    contracts.mockReturnValue(of([]));
    form(fixture).patchValue({ type: 'CUSTOMER_PAYMENT', counterpartyId: 5 });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text(fixture)).toContain('No active customer contract with this counterparty');
  });

  it('asks for a contract on supplier refunds', async () => {
    api.create.mockReturnValue(of({ id: 99 }));
    const fixture = render({ kind: RECEIPTS });
    form(fixture).patchValue({
      transactionDateTime: '2026-11-26T10:30',
      type: 'SUPPLIER_REFUND',
      accountId: 11,
      counterpartyId: 5,
      amount: 50,
    });
    await fixture.whenStable();

    await save(fixture);

    expect(api.create).toHaveBeenCalledWith(
      RECEIPTS,
      expect.objectContaining({ contractId: 3, allocations: undefined }),
    );
  });

  it('sends no allocations for other payment types', async () => {
    api.create.mockReturnValue(of({ id: 99 }));
    const fixture = render();
    form(fixture).patchValue({
      transactionDateTime: '2026-11-26T10:30',
      type: 'RENT',
      accountId: 11,
      counterpartyId: 5,
      amount: 100,
    });

    await save(fixture);

    expect(api.create).toHaveBeenCalledWith(
      PAYMENTS,
      expect.objectContaining({ allocations: undefined, contractId: undefined }),
    );
  });
});
