import { niceMax, percentOf } from './nice-scale';

describe('niceMax', () => {
  it.each([
    [12000, 20000],
    [4635, 5000],
    [2100, 2500],
    [1, 1],
    [0, 1],
  ])('rounds %d up to %d', (value, expected) => {
    expect(niceMax(value)).toBe(expected);
  });
});

describe('percentOf', () => {
  it('caps at the full height and survives an empty scale', () => {
    expect(percentOf(150, 100)).toBe(100);
    expect(percentOf(5, 0)).toBe(0);
  });
});
