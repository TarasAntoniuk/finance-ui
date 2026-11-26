import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { Counterparty } from '../../../core/api/models';
import { ActionRunner } from '../../../core/errors/action-runner';
import { ReferenceDataApi } from '../reference-data.api';
import { CounterpartiesApi } from './counterparties.api';
import { CounterpartyFormData, CounterpartyFormDialog } from './counterparty-form-dialog';

describe('CounterpartyFormDialog', () => {
  const api = { create: vi.fn(), update: vi.fn() };
  const dialogRef = { close: vi.fn() };

  function render(data: CounterpartyFormData = {}) {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [CounterpartyFormDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: CounterpartiesApi, useValue: api },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        {
          provide: ReferenceDataApi,
          useValue: { countries: () => of([{ id: 7, name: 'Spain' }]) },
        },
      ],
    });
    const fixture = TestBed.createComponent(CounterpartyFormDialog);
    fixture.detectChanges();
    return fixture.componentInstance as unknown as {
      form: { patchValue(value: object): void };
      save(): Promise<void>;
    };
  }

  it('rejects a form without the required fields', async () => {
    await render().save();

    expect(api.create).not.toHaveBeenCalled();
  });

  it('creates a counterparty with blank optional fields omitted', async () => {
    api.create.mockReturnValue(of({ id: 9 }));
    const dialog = render();
    dialog.form.patchValue({ name: ' Iberia Trade ', code: 'IT-1', type: 'CUSTOMER', phone: ' ' });

    await dialog.save();

    expect(api.create).toHaveBeenCalledWith({
      name: 'Iberia Trade',
      code: 'IT-1',
      type: 'CUSTOMER',
      taxNumber: undefined,
      countryId: undefined,
      email: undefined,
      phone: undefined,
      address: undefined,
      notes: undefined,
      isActive: true,
    });
    expect(dialogRef.close).toHaveBeenCalledWith({ id: 9 });
  });

  it('updates an existing counterparty', async () => {
    const existing: Counterparty = { id: 3, name: 'Aguas', code: 'W', type: 'SUPPLIER' };
    api.update.mockReturnValue(of(existing));

    await render({ counterparty: existing }).save();

    expect(api.update).toHaveBeenCalledWith(3, expect.objectContaining({ name: 'Aguas' }));
  });
});
