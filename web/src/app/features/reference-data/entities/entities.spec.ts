import { EntityConfig } from '../entity/entity-config';
import { ACCOUNTING_POLICIES } from './accounting-policies';
import { BANKS } from './banks';
import { CONTRACTS } from './contracts';
import { COUNTERPARTIES } from './counterparties';
import { COUNTRIES } from './countries';
import { CURRENCIES } from './currencies';
import { EXCHANGE_RATES } from './exchange-rates';
import { ITEMS } from './items';
import { ORGANIZATIONS } from './organizations';
import { WAREHOUSES } from './warehouses';

const CONFIGS: readonly EntityConfig[] = [
  BANKS,
  CURRENCIES,
  COUNTRIES,
  ORGANIZATIONS,
  EXCHANGE_RATES,
  ACCOUNTING_POLICIES,
  COUNTERPARTIES,
  ITEMS,
  CONTRACTS,
  WAREHOUSES,
];

describe.each(CONFIGS.map((config) => [config.title, config] as const))(
  '%s config',
  (_, config) => {
    it('maps an entity only to declared fields', () => {
      const fieldKeys = config.fields.map((field) => field.key);
      const formKeys = Object.keys(config.toFormValue({ id: 1 } as never));

      expect(fieldKeys).toEqual(expect.arrayContaining(formKeys));
    });

    it('has unique column and field keys', () => {
      const columns = config.columns.map((column) => column.key);
      const fields = config.fields.map((field) => field.key);

      expect(new Set(columns).size).toBe(columns.length);
      expect(new Set(fields).size).toBe(fields.length);
    });

    it('gives phones a card title', () => {
      expect(config.columns.some((column) => column.role === 'title')).toBe(true);
    });

    it('only lets administrators change shared master data', () => {
      if (['Banks', 'Currencies', 'Countries', 'Exchange rates'].includes(config.title)) {
        expect([config.createBy, config.editBy]).toEqual(['ADMIN', 'ADMIN']);
      }
    });
  },
);
