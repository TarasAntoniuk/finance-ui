import { components } from './schema';

export type Schemas = components['schemas'];

export type DocumentStatus = 'DRAFT' | 'POSTED' | 'CANCELLED';
export type HolderType = Schemas['BankAccountResponseDto']['holderType'];

export type BankAccount = Schemas['BankAccountResponseDto'] & { readonly id: number };
export type Counterparty = Schemas['CounterpartyResponseDto'] & { readonly id: number };
export type Currency = Schemas['CurrencyResponseDto'] & { readonly id: number };
export type Organization = Schemas['OrganizationResponseDto'] & { readonly id: number };
export type Bank = Schemas['BankResponseDto'] & { readonly id: number };
export type Country = Schemas['CountryResponseDto'] & { readonly id: number };
export type Item = Schemas['ItemResponse'] & { readonly id: number };
export type ItemType = NonNullable<Schemas['ItemResponse']['type']>;
export type VatCategory = NonNullable<Schemas['ItemResponse']['vatCategory']>;
export type Contract = Schemas['ContractResponse'] & { readonly id: number };
export type ContractType = NonNullable<Schemas['ContractResponse']['type']>;
export type Warehouse = Schemas['WarehouseResponse'] & { readonly id: number };
export type AccountStatus = NonNullable<Schemas['BankAccountResponseDto']['status']>;

export interface PageMetadata {
  readonly currentPage: number;
  readonly totalPages: number;
  readonly pageSize: number;
  readonly totalElements: number;
}

export interface Page<T> {
  readonly content: readonly T[];
  readonly metadata: PageMetadata;
}

export interface PageRequest {
  readonly page: number;
  readonly size: number;
}

export const DEFAULT_PAGE_SIZE = 20;
export const LOOKUP_PAGE_SIZE = 500;
