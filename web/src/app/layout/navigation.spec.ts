import {
  NAVIGATION,
  NavNode,
  isSection,
  navPages,
  sectionsLeadingTo,
  visibleNavigation,
} from './navigation';

const sectionIds = (nodes: readonly NavNode[]): string[] =>
  nodes.filter(isSection).flatMap((section) => [section.id, ...sectionIds(section.children)]);

describe('navigation', () => {
  it('gives every page a unique path and every section a unique id', () => {
    const paths = navPages().map((page) => page.path);
    const ids = sectionIds(NAVIGATION);

    expect(new Set(paths).size).toBe(paths.length);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('marks pages under an admin-only section as admin-only', () => {
    const adminPaths = navPages()
      .filter((page) => page.adminOnly)
      .map((page) => page.path);

    expect(adminPaths).toEqual(['admin/users', 'admin/rate-sync']);
  });

  it('drops admin-only sections for other roles', () => {
    expect(sectionIds(visibleNavigation(NAVIGATION, false))).not.toContain('administration');
    expect(sectionIds(visibleNavigation(NAVIGATION, true))).toContain('administration');
  });

  it('finds the sections leading to a nested page, outermost first', () => {
    expect(sectionsLeadingTo('/bank-payments?page=2')).toEqual(['banking', 'banking-documents']);
    expect(sectionsLeadingTo('/exchange-rates')).toEqual(['classifiers', 'currencies']);
  });

  it('opens the report section for a report detail page', () => {
    expect(sectionsLeadingTo('/reports/account-turnovers/7')).toEqual([
      'banking',
      'banking-reports',
    ]);
  });

  it('finds no sections for a top-level page or an unknown url', () => {
    expect(sectionsLeadingTo('/dashboard')).toEqual([]);
    expect(sectionsLeadingTo('/nowhere')).toEqual([]);
  });
});
