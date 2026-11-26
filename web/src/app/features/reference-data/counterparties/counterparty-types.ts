import { CounterpartyType } from './counterparties.api';

export const COUNTERPARTY_TYPES: Readonly<Record<CounterpartyType, string>> = {
  CUSTOMER: 'Customer',
  SUPPLIER: 'Supplier',
  BOTH: 'Customer and supplier',
};

export const COUNTERPARTY_TYPE_OPTIONS = Object.entries(COUNTERPARTY_TYPES).map(
  ([value, label]) => ({ value: value as CounterpartyType, label }),
);
