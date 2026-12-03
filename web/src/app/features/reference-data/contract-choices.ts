import { Signal, computed, effect, inject, isSignal, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { catchError, of, switchMap } from 'rxjs';
import { Contract, ContractType } from '../../core/api/models';
import { formatDate } from '../../shared/format/date-time';
import { SelectOption } from './entity/entity-config';
import { ReferenceDataApi } from './reference-data.api';

/** What a document allows: its organization (null: any) and its currency (empty: any). */
export interface ContractScope {
  readonly organizationId: number | null;
  readonly currencyCode: string;
}

/** The contract a saved document already references, shown even when it is no longer active. */
export interface ContractRef {
  readonly id: number;
  readonly number: string;
  readonly counterpartyId: number;
}

/** The reference of a saved document, or null when it has none yet. */
export function contractRef(
  id: number | undefined,
  number: string | undefined,
  counterpartyId: number | undefined,
): ContractRef | null {
  return id === undefined || counterpartyId === undefined
    ? null
    : { id, number: number ?? `#${id}`, counterpartyId };
}

export function contractLabel(contract: Contract): string {
  const parts = [contract.number ?? `#${contract.id}`, formatDate(contract.contractDate)];
  return [...parts, contract.currencyCode].filter(Boolean).join(' · ');
}

/** Contracts in the document's organization and, when a contract fixes one, its currency. */
export function usableContracts(
  contracts: readonly Contract[],
  scope: ContractScope,
): readonly Contract[] {
  return contracts.filter(
    (contract) =>
      (scope.organizationId === null || contract.organizationId === scope.organizationId) &&
      (!contract.currencyCode ||
        !scope.currencyCode ||
        contract.currencyCode === scope.currencyCode),
  );
}

/**
 * Contract options for a document form: the counterparty's active contracts of `type` within
 * `scope`, plus the document's own contract. A sole option is chosen for the user.
 * Call in an injection context; a null counterparty or type means no contract is needed.
 */
export function contractChoices(
  type: ContractType | Signal<ContractType | null>,
  control: FormControl<number | null>,
  counterpartyId: Signal<number | null>,
  scope: Signal<ContractScope>,
  current: Signal<ContractRef | null>,
): Signal<readonly SelectOption[]> {
  const lookups = inject(ReferenceDataApi);
  const contractType = isSignal(type) ? type : signal(type);
  const wanted = computed(() => {
    const id = counterpartyId();
    const kind = contractType();
    return id === null || kind === null ? null : { id, kind };
  });
  const contracts = toSignal(
    toObservable(wanted).pipe(
      switchMap((query) =>
        query === null
          ? of([] as readonly Contract[])
          : lookups
              .contracts(query.id, query.kind)
              .pipe(catchError(() => of([] as readonly Contract[]))),
      ),
    ),
    { initialValue: [] as readonly Contract[] },
  );
  const options = computed<readonly SelectOption[]>(() => {
    const usable = usableContracts(contracts(), scope()).map((contract) => ({
      value: contract.id,
      label: contractLabel(contract),
    }));
    const own = current();
    const keepsOwn =
      own !== null &&
      own.counterpartyId === counterpartyId() &&
      !usable.some((option) => option.value === own.id);
    return keepsOwn ? [...usable, { value: own.id, label: own.number }] : usable;
  });
  effect(() => {
    const [only, ...others] = options();
    untracked(() => {
      if (only && others.length === 0 && control.enabled && control.value === null) {
        control.setValue(only.value as number);
      }
    });
  });
  return options;
}
