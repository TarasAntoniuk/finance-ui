import { Warehouse } from '../../../core/api/models';
import { translate } from '../../../core/i18n/translate';
import { activeStatus, defineEntity } from '../entity/entity-config';
import { organizationOptions } from '../entity/lookup-options';

const MAX_CODE = 50;
const MAX_NAME = 255;
const MAX_ADDRESS = 500;

/** The organization is fixed once a warehouse exists; deleting one that holds stock is refused. */
export const WAREHOUSES = defineEntity<Warehouse>({
  title: translate('referenceData.warehouses.title'),
  texts: 'referenceData.warehouses',
  resource: '/api/warehouses',
  paged: true,
  createBy: 'WRITER',
  editBy: 'WRITER',
  isActive: (warehouse) => warehouse.isActive !== false,
  listFilters: { activeOnly: true },
  columns: [
    {
      key: 'code',
      header: translate('fields.code'),
      value: (warehouse) => warehouse.code ?? '—',
      role: 'title',
      nowrap: true,
    },
    {
      key: 'name',
      header: translate('field.name'),
      value: (warehouse) => warehouse.name ?? '—',
      role: 'subtitle',
    },
    {
      key: 'address',
      header: translate('fields.address'),
      value: (warehouse) => warehouse.address ?? '—',
    },
    { key: 'status', header: translate('field.status'), value: activeStatus, role: 'status' },
  ],
  fields: [
    {
      key: 'organizationId',
      label: translate('field.organization'),
      type: 'select',
      required: true,
      fixedOnEdit: true,
      wide: true,
      options: organizationOptions,
    },
    {
      key: 'code',
      label: translate('fields.code'),
      type: 'text',
      required: true,
      maxLength: MAX_CODE,
      hint: translate('referenceData.warehouses.codeHint'),
    },
    {
      key: 'name',
      label: translate('field.name'),
      type: 'text',
      required: true,
      maxLength: MAX_NAME,
    },
    {
      key: 'address',
      label: translate('fields.address'),
      type: 'textarea',
      maxLength: MAX_ADDRESS,
    },
  ],
  toFormValue: (warehouse) => ({
    organizationId: warehouse.organizationId,
    code: warehouse.code,
    name: warehouse.name,
    address: warehouse.address,
  }),
});
