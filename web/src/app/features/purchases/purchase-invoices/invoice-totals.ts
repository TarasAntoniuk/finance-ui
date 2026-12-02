import { VatCategory } from '../../../core/api/models';

export interface LineAmounts {
  readonly quantity: number | null;
  readonly unitPriceNet: number | null;
  readonly vatCategory: VatCategory | null;
  readonly vatRate: number | null;
}

export interface VatGroupTotal {
  readonly category: VatCategory;
  readonly rate: number;
  readonly taxableAmount: number;
  readonly vatAmount: number;
}

export interface InvoiceTotals {
  readonly totalNet: number;
  readonly totalVat: number;
  readonly totalGross: number;
  readonly vatBreakdown: readonly VatGroupTotal[];
}

const QUANTITY_SCALE = 4;
const PRICE_SCALE = 4;
const RATE_SCALE = 2;
const CENTS_SCALE = 2;
const PERCENT_SCALE = 2;
const TEN = 10n;
const CENTS_PER_UNIT = 100;

/**
 * Mirrors the server (EN 16931 BG-23): each line net is rounded half-up to cents, then VAT is
 * rounded once per category and rate group. Integer arithmetic keeps it exact; the server's
 * figures still win once the invoice is saved.
 */
export function invoiceTotals(lines: readonly LineAmounts[]): InvoiceTotals {
  const groups = new Map<string, { category: VatCategory; rate: number; netCents: bigint }>();
  for (const line of lines) {
    const priced = pricedLine(line);
    if (!priced) {
      continue;
    }
    const key = `${priced.category}|${priced.rate}`;
    const group = groups.get(key) ?? { category: priced.category, rate: priced.rate, netCents: 0n };
    group.netCents += priced.netCents;
    groups.set(key, group);
  }
  const vatBreakdown = [...groups.values()]
    .sort((a, b) => a.category.localeCompare(b.category) || a.rate - b.rate)
    .map((group) => ({
      category: group.category,
      rate: group.rate,
      netCents: group.netCents,
      vatCents: vatCents(group.netCents, group.rate),
    }));
  const netCents = vatBreakdown.reduce((sum, group) => sum + group.netCents, 0n);
  const totalVatCents = vatBreakdown.reduce((sum, group) => sum + group.vatCents, 0n);
  return {
    totalNet: fromCents(netCents),
    totalVat: fromCents(totalVatCents),
    totalGross: fromCents(netCents + totalVatCents),
    vatBreakdown: vatBreakdown.map((group) => ({
      category: group.category,
      rate: group.rate,
      taxableAmount: fromCents(group.netCents),
      vatAmount: fromCents(group.vatCents),
    })),
  };
}

export function lineNet(quantity: number | null, unitPriceNet: number | null): number | null {
  if (!isAmount(quantity) || !isAmount(unitPriceNet)) {
    return null;
  }
  return fromCents(lineNetCents(quantity, unitPriceNet));
}

function pricedLine(
  line: LineAmounts,
): { category: VatCategory; rate: number; netCents: bigint } | null {
  const { quantity, unitPriceNet, vatCategory, vatRate } = line;
  if (!isAmount(quantity) || !isAmount(unitPriceNet) || !vatCategory || !isAmount(vatRate)) {
    return null;
  }
  return { category: vatCategory, rate: vatRate, netCents: lineNetCents(quantity, unitPriceNet) };
}

function lineNetCents(quantity: number, unitPriceNet: number): bigint {
  const product = scaled(quantity, QUANTITY_SCALE) * scaled(unitPriceNet, PRICE_SCALE);
  return divideHalfUp(product, TEN ** BigInt(QUANTITY_SCALE + PRICE_SCALE - CENTS_SCALE));
}

function vatCents(netCents: bigint, rate: number): bigint {
  return divideHalfUp(
    netCents * scaled(rate, RATE_SCALE),
    TEN ** BigInt(RATE_SCALE + PERCENT_SCALE),
  );
}

function scaled(value: number, scale: number): bigint {
  return BigInt(value.toFixed(scale).replace('.', ''));
}

/** Half-up division for non-negative operands. */
function divideHalfUp(dividend: bigint, divisor: bigint): bigint {
  return (dividend * 2n + divisor) / (2n * divisor);
}

function fromCents(cents: bigint): number {
  return Number(cents) / CENTS_PER_UNIT;
}

function isAmount(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 0;
}
