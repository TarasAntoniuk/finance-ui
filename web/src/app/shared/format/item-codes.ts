import { ItemType, VatCategory } from '../../core/api/models';
import { activeLocale } from '../../core/i18n/language';
import { translate } from '../../core/i18n/translate';

/** Common UN/ECE Recommendation 20 unit codes; any other valid code is shown as is. */
export const UNIT_LABELS: Readonly<Record<string, string>> = {
  C62: translate('unit.C62'),
  H87: translate('unit.H87'),
  SET: translate('unit.SET'),
  PR: translate('unit.PR'),
  E48: translate('unit.E48'),
  LS: translate('unit.LS'),
  MIN: translate('unit.MIN'),
  HUR: translate('unit.HUR'),
  DAY: translate('unit.DAY'),
  WEE: translate('unit.WEE'),
  MON: translate('unit.MON'),
  ANN: translate('unit.ANN'),
  GRM: translate('unit.GRM'),
  KGM: translate('unit.KGM'),
  TNE: translate('unit.TNE'),
  MTR: translate('unit.MTR'),
  KMT: translate('unit.KMT'),
  MTK: translate('unit.MTK'),
  MTQ: translate('unit.MTQ'),
  LTR: translate('unit.LTR'),
  KWH: translate('unit.KWH'),
};

/** EN 16931 VAT category codes (UNCL 5305). */
export const VAT_CATEGORY_LABELS: Readonly<Record<VatCategory, string>> = {
  S: translate('vatCategory.S'),
  Z: translate('vatCategory.Z'),
  E: translate('vatCategory.E'),
  AE: translate('vatCategory.AE'),
  K: translate('vatCategory.K'),
  G: translate('vatCategory.G'),
  O: translate('vatCategory.O'),
};

export const ITEM_TYPE_LABELS: Readonly<Record<ItemType, string>> = {
  SERVICE: translate('itemType.SERVICE'),
  GOODS: translate('itemType.GOODS'),
};

const EMPTY_VALUE = '—';
/** Quantities keep four decimals, as the server stores them. */
export const QUANTITY_DECIMALS = 4;

const quantityFormat = new Intl.NumberFormat(activeLocale(), {
  maximumFractionDigits: QUANTITY_DECIMALS,
});

/** `12.5 KGM`: up to four decimals, as the server keeps them, followed by the unit code. */
export function formatQuantity(
  quantity: number | null | undefined,
  unitCode?: string | null,
): string {
  if (quantity === null || quantity === undefined) {
    return EMPTY_VALUE;
  }
  const formatted = quantityFormat.format(quantity);
  return unitCode ? `${formatted} ${unitCode}` : formatted;
}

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
