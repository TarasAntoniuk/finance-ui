import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { Column } from '../../../shared/ui/data-list/column';
import { ReferenceDataApi } from '../reference-data.api';
import { Translations } from '../../../core/i18n/translations/en';

/** Any reference-data record: every one has a numeric id. */
export interface Entity {
  readonly id: number;
}

/** ADMIN: administrators only. WRITER: users and administrators. */
export type Permission = 'ADMIN' | 'WRITER';

export type FieldValue = string | number | boolean | null;

export interface SelectOption {
  readonly value: string | number;
  readonly label: string;
}

export type FieldType = 'text' | 'email' | 'number' | 'textarea' | 'select' | 'checkbox' | 'date';

export interface FieldDef {
  /** The request property this field fills, e.g. `countryId`. */
  readonly key: string;
  readonly label: string;
  readonly type: FieldType;
  readonly required?: boolean;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly min?: number;
  readonly max?: number;
  readonly pattern?: RegExp;
  readonly hint?: string;
  readonly wide?: boolean;
  readonly defaultValue?: FieldValue;
  /** Set on creation only: shown read-only when editing, and still sent with the update. */
  readonly fixedOnEdit?: boolean;
  readonly options?: (lookups: ReferenceDataApi) => Observable<readonly SelectOption[]>;
}

export interface DateFilter {
  readonly label: string;
  /** API path listing the entities for one date. */
  readonly path: (isoDate: string) => string;
}

/** Server-side list filters; only for paged resources. */
export interface ListFilters {
  /** Label of a free-text search box, sent as `q`. */
  readonly searchLabel?: string;
  /** Adds an "Active only" toggle, sent as `activeOnly`. */
  readonly activeOnly?: boolean;
}

export interface ListFilterValues {
  readonly search: string;
  readonly activeOnly: boolean;
}

/** Every key under `referenceData` that holds an entity's texts. */
export type EntityTexts = `referenceData.${Exclude<keyof Translations['referenceData'], 'common'>}`;

export interface EntityConfig<T extends { readonly id: number } = { readonly id: number }> {
  readonly title: string;
  /** Prefix of this entity's own texts: `${texts}.created`. */
  readonly texts: EntityTexts;
  readonly resource: string;
  /** True when the list endpoint returns a page; false when it returns every row at once. */
  readonly paged: boolean;
  readonly columns: readonly Column<T>[];
  readonly fields: readonly FieldDef[];
  /** Maps an entity to form values keyed like `fields`. */
  readonly toFormValue: (entity: T) => Readonly<Record<string, FieldValue | undefined>>;
  readonly createBy: Permission;
  readonly editBy: Permission;
  /** Present when the resource has `/activate` and `/deactivate` endpoints. */
  readonly isActive?: (entity: T) => boolean;
  readonly dateFilter?: DateFilter;
  readonly listFilters?: ListFilters;
}

export const ENTITY_CONFIG = new InjectionToken<EntityConfig>('ENTITY_CONFIG');

export function defineEntity<T extends { readonly id: number }>(
  config: EntityConfig<T>,
): EntityConfig {
  return config as unknown as EntityConfig;
}

export function activeStatus(entity: { readonly isActive?: boolean }): string {
  return entity.isActive === false ? 'INACTIVE' : 'ACTIVE';
}
