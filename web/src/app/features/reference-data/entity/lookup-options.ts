import { map, of } from 'rxjs';
import { ReferenceDataApi } from '../reference-data.api';
import { SelectOption } from './entity-config';

export const countryOptions = (lookups: ReferenceDataApi) =>
  lookups.countries().pipe(map((all) => all.map((country) => option(country.id, country.name))));

export const currencyOptions = (lookups: ReferenceDataApi) =>
  lookups
    .currencies()
    .pipe(
      map((all) =>
        all.map((currency) => option(currency.id, `${currency.code} · ${currency.name}`)),
      ),
    );

export const organizationOptions = (lookups: ReferenceDataApi) =>
  lookups
    .organizations()
    .pipe(map((all) => all.map((organization) => option(organization.id, organization.name))));

export const counterpartyOptions = (lookups: ReferenceDataApi) =>
  lookups
    .counterparties()
    .pipe(map((all) => all.map((counterparty) => option(counterparty.id, counterparty.name))));

/** Options for a fixed enum given as `{ VALUE: 'Label' }`. */
export function enumOptions(labels: Readonly<Record<string, string>>) {
  const options = Object.entries(labels).map(([value, label]) => option(value, label));
  return () => of(options);
}

function option(value: string | number, label: string): SelectOption {
  return { value, label };
}
