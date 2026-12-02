import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { BankAccountFormDialog } from './bank-account-form-dialog';
import { BankAccountsApi } from './bank-accounts.api';

describe('BankAccountFormDialog', () => {
  const api = { create: vi.fn(), update: vi.fn() };
  const dialogRef = { close: vi.fn() };

  function render() {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [BankAccountFormDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: {} },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: BankAccountsApi, useValue: api },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        { provide: AuthService, useValue: { currentUser: signal({ organizationId: 1 }) } },
        {
          provide: ReferenceDataApi,
          useValue: {
            organizations: () => of([{ id: 1, name: 'Bronya LLC' }]),
            counterparties: () => of([{ id: 5, name: 'Landlord' }]),
            banks: () => of([{ id: 22, name: 'BBVA', swiftCode: 'BBVAESMM' }]),
            currencies: () => of([{ id: 2, code: 'EUR', name: 'Euro' }]),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(BankAccountFormDialog);
    fixture.detectChanges();
    return fixture.componentInstance as unknown as {
      form: {
        patchValue(value: object): void;
        controls: Record<string, { value: unknown; setValue(value: unknown): void }>;
      };
      save(): Promise<void>;
    };
  }

  it('starts with the user organization as holder', () => {
    expect(render().form.controls['holderId'].value).toBe(1);
  });

  it('clears the holder when the holder type changes', () => {
    const dialog = render();

    dialog.form.controls['holderType'].setValue('COUNTERPARTY');

    expect(dialog.form.controls['holderId'].value).toBeNull();
  });

  it('creates an account with trimmed values', async () => {
    api.create.mockReturnValue(of({ id: 9 }));
    const dialog = render();
    dialog.form.patchValue({
      accountNumber: ' ES0012 ',
      accountName: ' ',
      bankId: 22,
      currencyId: 2,
    });

    await dialog.save();

    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({
        holderType: 'ORGANIZATION',
        holderId: 1,
        accountNumber: 'ES0012',
        accountName: undefined,
        bankId: 22,
        currencyId: 2,
        isDefault: false,
      }),
    );
    expect(dialogRef.close).toHaveBeenCalledWith({ id: 9 });
  });
});
