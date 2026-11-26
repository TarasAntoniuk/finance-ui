const NICE_STEPS = [1, 2, 2.5, 5, 10];

/** Rounds a maximum up to a readable axis top: 1, 2, 2.5 or 5 times a power of ten. */
export function niceMax(value: number): number {
  if (value <= 0) {
    return 1;
  }
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = NICE_STEPS.find((candidate) => candidate * magnitude >= value) ?? 10;
  return step * magnitude;
}

export function percentOf(value: number, max: number): number {
  return max <= 0 ? 0 : Math.min(100, (value / max) * 100);
}
