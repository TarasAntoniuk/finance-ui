import { TranslatedPaginatorIntl } from './translated-paginator-intl';

describe('TranslatedPaginatorIntl', () => {
  const intl = new TranslatedPaginatorIntl();

  it('labels the page size selector', () => {
    expect(intl.itemsPerPageLabel).toBe('Items per page:');
  });

  it('describes the visible range, clamped to the total', () => {
    expect(intl.getRangeLabel(2, 10, 25)).toBe('21 – 25 of 25');
  });

  it('describes an empty list', () => {
    expect(intl.getRangeLabel(0, 10, 0)).toBe('0 of 0');
  });
});
