import { FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { FieldDef, FieldValue } from './entity-config';
import { translate, translatePlural } from '../../../core/i18n/translate';

type FormValue = Readonly<Record<string, FieldValue | undefined>>;

export function buildEntityForm(
  fields: readonly FieldDef[],
  initial: FormValue = {},
): FormGroup<Record<string, FormControl<FieldValue>>> {
  const controls: Record<string, FormControl<FieldValue>> = {};
  for (const field of fields) {
    const value = initial[field.key] ?? field.defaultValue ?? emptyValue(field);
    controls[field.key] = new FormControl<FieldValue>(value, validatorsFor(field));
  }
  return new FormGroup(controls);
}

/** Turns form values into a request: text trimmed, blanks omitted, numbers kept as numbers. */
export function toEntityRequest(
  fields: readonly FieldDef[],
  value: FormValue,
): Record<string, FieldValue> {
  const request: Record<string, FieldValue> = {};
  for (const field of fields) {
    const raw = value[field.key];
    const cleaned = typeof raw === 'string' ? raw.trim() : raw;
    if (cleaned !== '' && cleaned !== null && cleaned !== undefined) {
      request[field.key] = field.type === 'number' ? Number(cleaned) : cleaned;
    }
  }
  return request;
}

function emptyValue(field: FieldDef): FieldValue {
  if (field.type === 'checkbox') {
    return false;
  }
  return field.type === 'select' || field.type === 'number' ? null : '';
}

function validatorsFor(field: FieldDef): ValidatorFn[] {
  const validators: ValidatorFn[] = [];
  if (field.required) {
    validators.push(Validators.required);
  }
  if (field.minLength !== undefined) {
    validators.push(Validators.minLength(field.minLength));
  }
  if (field.maxLength !== undefined) {
    validators.push(Validators.maxLength(field.maxLength));
  }
  if (field.min !== undefined) {
    validators.push(Validators.min(field.min));
  }
  if (field.max !== undefined) {
    validators.push(Validators.max(field.max));
  }
  if (field.pattern) {
    validators.push(Validators.pattern(field.pattern));
  }
  if (field.type === 'email') {
    validators.push(Validators.email);
  }
  return validators;
}

/** One message covering every rule on a field, shown under it when invalid. */
export function fieldError(field: FieldDef): string {
  const rules: string[] = [];
  if (field.required) {
    rules.push(translate('referenceData.common.rules.required'));
  }
  if (field.minLength !== undefined && field.minLength === field.maxLength) {
    rules.push(translatePlural('referenceData.common.rules.exactly', field.minLength));
  } else {
    if (field.minLength !== undefined) {
      rules.push(translatePlural('referenceData.common.rules.atLeast', field.minLength));
    }
    if (field.maxLength !== undefined) {
      rules.push(translatePlural('referenceData.common.rules.atMost', field.maxLength));
    }
  }
  if (field.min !== undefined) {
    rules.push(translate('referenceData.common.rules.minimum', { value: field.min }));
  }
  if (field.max !== undefined) {
    rules.push(translate('referenceData.common.rules.maximum', { value: field.max }));
  }
  if (field.type === 'email') {
    rules.push(translate('referenceData.common.rules.email'));
  }
  if (field.hint) {
    rules.push(field.hint);
  }
  return rules.join(', ') || translate('referenceData.common.rules.invalid');
}
