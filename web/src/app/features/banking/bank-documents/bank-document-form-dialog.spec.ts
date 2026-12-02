import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { BankAccount } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { Notifier } from '../../../core/errors/notifier';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { BankDocument } from './bank-document';
import { BankDocumentFormData, BankDocumentFormDialog } from './bank-document-form-dialog';
import { PAYMENTS } from './bank-document-kinds';
import { BankDocumentsApi } from './bank-documents.api';

const ACCOUNT: BankAccount = {
  id: 11,
  accountNumber: 'ES01',
  holderType: 'ORGANIZATION',
  holderId: 1,
  currency: { id: 2, code: 'EUR', name: 'Euro', numericCode: '978', minorUnit: 2 },
};

type FormValue = Record<string, unknown>;

describe('BankDocumentFormDialog', () => {
  const api = { create: vi.fn(), update: vi.fn() };
  const dialogRef = { close: vi.fn() };

  function render(
    data: BankDocumentFormData = { kind: PAYMENTS },
  ): ComponentFixture<BankDocumentFormDialog> {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [BankDocumentFormDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: BankDocumentsApi, useValue: api },
        { provide: Notifier, useValue: { error: vi.fn() } },
        { provide: AuthService, useValue: { currentUser: signal({ organizationId: 1 }) } },
        {
          provide: ReferenceDataApi,
          useValue: {
            organizations: () => of([{ id: 1, name: 'Bronya LLC' }]),
            counterparties: () => of([{ id: 5, name: 'Landlord' }]),
            currencies: () => of([ACCOUNT.currency]),
            bankAccounts: () => of([ACCOUNT]),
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
});
