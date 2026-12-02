import { FieldDef } from './entity-config';
import { buildEntityForm, fieldError, toEntityRequest } from './entity-form';

const FIELDS: readonly FieldDef[] = [
  { key: 'name', label: 'Name', type: 'text', required: true, maxLength: 5 },
  { key: 'minorUnit', label: 'Decimals', type: 'number', min: 0, max: 4 },
  { key: 'countryId', label: 'Country', type: 'select' },
  { key: 'isActive', label: 'Active', type: 'checkbox', defaultValue: true },
  { key: 'email', label: 'Email', type: 'email' },
];

describe('buildEntityForm', () => {
  it('uses empty values and defaults for a new entity', () => {
    expect(buildEntityForm(FIELDS).getRawValue()).toEqual({
      name: '',
      minorUnit: null,
      countryId: null,
      isActive: true,
      email: '',
    });
  });

  it('fills values from an existing entity', () => {
    const form = buildEntityForm(FIELDS, { name: 'EUR', countryId: 7 });

    expect(form.controls['name'].value).toBe('EUR');
    expect(form.controls['countryId'].value).toBe(7);
  });

  it('applies the field rules', () => {
    const form = buildEntityForm(FIELDS);
    form.patchValue({ name: 'too long', minorUnit: 9, email: 'nope' });

    expect(form.controls['name'].hasError('maxlength')).toBe(true);
    expect(form.controls['minorUnit'].hasError('max')).toBe(true);
    expect(form.controls['email'].hasError('email')).toBe(true);
  });
});

describe('toEntityRequest', () => {
  it('trims text, omits blanks and keeps numbers numeric', () => {
    const request = toEntityRequest(FIELDS, {
      name: ' EUR ',
      minorUnit: '2' as unknown as number,
      countryId: null,
      isActive: false,
      email: '  ',
    });

    expect(request).toEqual({ name: 'EUR', minorUnit: 2, isActive: false });
  });
});

describe('fieldError', () => {
  it('lists every rule on the field', () => {
    expect(fieldError(FIELDS[0])).toBe('Required, at most 5 characters');
  });

  it('reads exact lengths naturally', () => {
    const field: FieldDef = {
      key: 'code',
      label: 'Code',
      type: 'text',
      minLength: 3,
      maxLength: 3,
    };

    expect(fieldError(field)).toBe('exactly 3 characters');
  });
});
