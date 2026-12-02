import { Contract } from '../../core/api/models';
import { contractLabel, contractRef, usableContracts } from './contract-choices';

const contract = (overrides: Partial<Contract>): Contract => ({
  id: 1,
  organizationId: 1,
  number: 'MAIN',
  contractDate: '2026-01-10',
  ...overrides,
});

describe('contract choices', () => {
  const any = contract({ id: 1 });
  const euro = contract({ id: 2, currencyCode: 'EUR' });
  const otherOrganization = contract({ id: 3, organizationId: 2 });

  it('keeps contracts in any currency and those fixed to the document currency', () => {
    const usable = usableContracts([any, euro, contract({ id: 4, currencyCode: 'USD' })], {
      organizationId: null,
      currencyCode: 'EUR',
    });

    expect(usable.map((each) => each.id)).toEqual([1, 2]);
  });

  it('keeps every currency until the document has one', () => {
    const usable = usableContracts([any, euro], { organizationId: null, currencyCode: '' });

    expect(usable).toHaveLength(2);
  });

  it('limits contracts to the chosen organization', () => {
    const usable = usableContracts([any, otherOrganization], {
      organizationId: 2,
      currencyCode: '',
    });

    expect(usable.map((each) => each.id)).toEqual([3]);
  });

  it('labels a contract by number, date and fixed currency', () => {
    expect(contractLabel(any)).toBe('MAIN · 10.01.2026');
    expect(contractLabel(euro)).toBe('MAIN · 10.01.2026 · EUR');
  });

  it('builds a reference only for a document that has a contract', () => {
    expect(contractRef(3, 'MAIN', 7)).toEqual({ id: 3, number: 'MAIN', counterpartyId: 7 });
    expect(contractRef(3, undefined, 7)).toEqual({ id: 3, number: '#3', counterpartyId: 7 });
    expect(contractRef(undefined, undefined, 7)).toBeNull();
  });
});
