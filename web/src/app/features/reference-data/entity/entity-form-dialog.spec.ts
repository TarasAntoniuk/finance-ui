import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { ReferenceDataApi } from '../reference-data.api';
import { CONTRACTS } from '../entities/contracts';
import { CURRENCIES } from '../entities/currencies';
import { EntityFormData, EntityFormDialog } from './entity-form-dialog';
import { EntityApi } from './entity.api';

describe('EntityFormDialog', () => {
  const api = { create: vi.fn(), update: vi.fn() };
  const dialogRef = { close: vi.fn() };

  function render(data: EntityFormData) {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [EntityFormDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: EntityApi, useValue: api },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        { provide: ReferenceDataApi, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(EntityFormDialog);
    fixture.detectChanges();
    return {
      element: fixture.nativeElement as HTMLElement,
      dialog: fixture.componentInstance as unknown as {
        form: { patchValue(value: object): void };
        save(): Promise<void>;
      },
    };
  }

  it('renders an input for every configured field', () => {
    const { element } = render({ config: CURRENCIES });

    expect(element.querySelectorAll('mat-form-field, mat-checkbox').length).toBe(
      CURRENCIES.fields.length,
    );
  });

  it('rejects a currency code that is not three capitals', async () => {
    const { dialog } = render({ config: CURRENCIES });
    dialog.form.patchValue({ code: 'eu', numericCode: '978', name: 'Euro' });

    await dialog.save();

    expect(api.create).not.toHaveBeenCalled();
  });

  it('creates a currency from the form values', async () => {
    api.create.mockReturnValue(of({ id: 5 }));
    const { dialog } = render({ config: CURRENCIES });
    dialog.form.patchValue({ code: 'PLN', numericCode: '985', name: 'Polish zloty' });

    await dialog.save();

    expect(api.create).toHaveBeenCalledWith(CURRENCIES, {
      code: 'PLN',
      numericCode: '985',
      name: 'Polish zloty',
      minorUnit: 2,
      isActive: true,
    });
    expect(dialogRef.close).toHaveBeenCalledWith({ id: 5 });
  });

  it('updates an existing entity by id', async () => {
    api.update.mockReturnValue(of({ id: 2 }));
    const euro = { id: 2, code: 'EUR', numericCode: '978', name: 'Euro', minorUnit: 2 };

    await render({ config: CURRENCIES, entity: euro }).dialog.save();

    expect(api.update).toHaveBeenCalledWith(
      CURRENCIES,
      2,
      expect.objectContaining({ code: 'EUR' }),
    );
  });

  it('keeps fields fixed on edit read-only and still sends them', async () => {
    api.update.mockReturnValue(of({ id: 3 }));
    const contract = {
      id: 3,
      counterpartyId: 7,
      type: 'SUPPLIER',
      number: 'MAIN',
      contractDate: '2026-01-10',
      currencyId: 2,
    };
    const { dialog } = renderWithLookups({ config: CONTRACTS, entity: contract });
    const controls = (
      dialog as unknown as { form: { controls: Record<string, { disabled: boolean }> } }
    ).form.controls;

    expect(['counterpartyId', 'type', 'currencyId'].map((key) => controls[key].disabled)).toEqual([
      true,
      true,
      true,
    ]);
    expect(controls['number'].disabled).toBe(false);

    dialog.form.patchValue({ number: '2026/15' });
    await dialog.save();

    expect(api.update).toHaveBeenCalledWith(CONTRACTS, 3, {
      counterpartyId: 7,
      type: 'SUPPLIER',
      number: '2026/15',
      contractDate: '2026-01-10',
      currencyId: 2,
    });
  });

  it('lets every field of a new contract be filled', () => {
    const { dialog } = renderWithLookups({ config: CONTRACTS });
    const controls = (
      dialog as unknown as { form: { controls: Record<string, { disabled: boolean }> } }
    ).form.controls;

    expect(Object.values(controls).some((control) => control.disabled)).toBe(false);
  });

  function renderWithLookups(data: EntityFormData) {
    TestBed.overrideProvider(ReferenceDataApi, {
      useValue: { counterparties: () => of([]), currencies: () => of([]) },
    });
    return render(data);
  }
});
