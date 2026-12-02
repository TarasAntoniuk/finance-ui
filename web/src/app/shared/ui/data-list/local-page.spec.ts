import { slicePage } from './local-page';

describe('slicePage', () => {
  it('returns the requested page', () => {
    expect(slicePage([1, 2, 3, 4, 5], 1, 2)).toEqual([3, 4]);
  });

  it('returns a short last page', () => {
    expect(slicePage([1, 2, 3], 1, 2)).toEqual([3]);
  });
});
