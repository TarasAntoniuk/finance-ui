import { Organization } from '../../../core/api/models';
import { defineEntity } from '../entity/entity-config';
import { countryOptions } from '../entity/lookup-options';

export const ORGANIZATIONS = defineEntity<Organization>({
  title: 'Organizations',
  noun: 'organization',
  resource: '/api/organizations',
  paged: true,
  createBy: 'ADMIN',
  editBy: 'WRITER',
  columns: [
    { key: 'name', header: 'Name', value: (organization) => organization.name, role: 'title' },
    {
      key: 'registration',
      header: 'Registration no.',
      value: (organization) => organization.registrationNumber ?? '—',
    },
    { key: 'vat', header: 'VAT no.', value: (organization) => organization.vatNumber ?? '—' },
    {
      key: 'country',
      header: 'Country',
      value: (organization) => organization.country?.name ?? '—',
      role: 'subtitle',
    },
    { key: 'email', header: 'Email', value: (organization) => organization.email ?? '—' },
  ],
  fields: [
    { key: 'name', label: 'Name', type: 'text', required: true, maxLength: 200, wide: true },
    { key: 'registrationNumber', label: 'Registration number', type: 'text', maxLength: 50 },
    { key: 'vatNumber', label: 'VAT number', type: 'text', maxLength: 50 },
    { key: 'countryId', label: 'Country', type: 'select', required: true, options: countryOptions },
    { key: 'email', label: 'Email', type: 'email', maxLength: 100 },
    { key: 'phone', label: 'Phone', type: 'text', maxLength: 20 },
    { key: 'address', label: 'Address', type: 'text', maxLength: 500, wide: true },
  ],
  toFormValue: (organization) => ({
    name: organization.name,
    registrationNumber: organization.registrationNumber,
    vatNumber: organization.vatNumber,
    countryId: organization.country?.id,
    email: organization.email,
    phone: organization.phone,
    address: organization.address,
  }),
});
