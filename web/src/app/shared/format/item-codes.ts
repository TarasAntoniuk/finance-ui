import { ItemType, VatCategory } from '../../core/api/models';

/** Common UN/ECE Recommendation 20 unit codes; any other valid code is shown as is. */
export const UNIT_LABELS: Readonly<Record<string, string>> = {
  C62: 'units',
  H87: 'pieces',
  SET: 'sets',
  PR: 'pairs',
  E48: 'service units',
  LS: 'lump sum',
  MIN: 'minutes',
  HUR: 'hours',
  DAY: 'days',
  WEE: 'weeks',
  MON: 'months',
  ANN: 'years',
  GRM: 'grams',
  KGM: 'kilograms',
  TNE: 'tonnes',
  MTR: 'metres',
  KMT: 'kilometres',
  MTK: 'square metres',
  MTQ: 'cubic metres',
  LTR: 'litres',
  KWH: 'kilowatt hours',
};

/** EN 16931 VAT category codes (UNCL 5305). */
export const VAT_CATEGORY_LABELS: Readonly<Record<VatCategory, string>> = {
  S: 'Standard rate',
  Z: 'Zero rated',
  E: 'Exempt',
  AE: 'Reverse charge',
  K: 'Intra-EU supply',
  G: 'Export outside the EU',
  O: 'Outside VAT scope',
};

export const ITEM_TYPE_LABELS: Readonly<Record<ItemType, string>> = {
  SERVICE: 'Service',
  GOODS: 'Goods',
};

const EMPTY_VALUE = '—';

/** `HUR · hours`; an unknown code stays as it is. */
export function formatUnit(code: string | null | undefined): string {
  if (!code) {
    return EMPTY_VALUE;
  }
  const label = UNIT_LABELS[code];
  return label ? `${code} · ${label}` : code;
}

/** `S · Standard rate 20%`; the rate is left out when it is not known. */
export function formatVat(category: VatCategory | null | undefined, rate?: number | null): string {
  if (!category) {
    return EMPTY_VALUE;
  }
  const described = `${category} · ${VAT_CATEGORY_LABELS[category]}`;
  return rate === null || rate === undefined ? described : `${described} ${formatPercent(rate)}`;
}

export function formatPercent(rate: number): string {
  return `${Number(rate.toFixed(2))}%`;
}
