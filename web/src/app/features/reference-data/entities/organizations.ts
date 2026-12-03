import { Organization } from '../../../core/api/models';
import { defineEntity } from '../entity/entity-config';
import { countryOptions } from '../entity/lookup-options';
import { translate } from '../../../core/i18n/translate';

export const ORGANIZATIONS = defineEntity<Organization>({
  title: translate('referenceData.organizations.title'),
  texts: 'referenceData.organizations',
  resource: '/api/organizations',
  paged: true,
  createBy: 'ADMIN',
  editBy: 'WRITER',
  columns: [
    {
      key: 'name',
      header: translate('field.name'),
      value: (organization) => organization.name,
      role: 'title',
    },
    {
      key: 'registration',
      header: translate('referenceData.organizations.registrationNo'),
      value: (organization) => organization.registrationNumber ?? '—',
    },
    {
      key: 'vat',
      header: translate('referenceData.organizations.vatNo'),
      value: (organization) => organization.vatNumber ?? '—',
    },
    {
      key: 'country',
      header: translate('fields.country'),
      value: (organization) => organization.country?.name ?? '—',
      role: 'subtitle',
    },
    {
      key: 'email',
      header: translate('fields.email'),
      value: (organization) => organization.email ?? '—',
    },
  ],
  fields: [
    {
      key: 'name',
      label: translate('field.name'),
      type: 'text',
      required: true,
      maxLength: 200,
      wide: true,
    },
    {
      key: 'registrationNumber',
      label: translate('referenceData.organizations.registrationNumber'),
      type: 'text',
      maxLength: 50,
    },
    {
      key: 'vatNumber',
      label: translate('referenceData.organizations.vatNumber'),
      type: 'text',
      maxLength: 50,
    },
    {
      key: 'countryId',
      label: translate('fields.country'),
      type: 'select',
      required: true,
      options: countryOptions,
    },
    { key: 'email', label: translate('fields.email'), type: 'email', maxLength: 100 },
    { key: 'phone', label: translate('fields.phone'), type: 'text', maxLength: 20 },
    {
      key: 'address',
      label: translate('fields.address'),
      type: 'text',
      maxLength: 500,
      wide: true,
    },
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
