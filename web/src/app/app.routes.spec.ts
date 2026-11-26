import { routes } from './app.routes';
import { NAV_ITEMS } from './layout/navigation';

describe('routes', () => {
  const shellChildren = routes[0].children ?? [];

  it('registers a route for every navigation item', () => {
    const paths = shellChildren.map((route) => route.path);

    for (const item of NAV_ITEMS) {
      expect(paths).toContain(item.path);
    }
  });

  it('redirects the empty path and unknown paths to the dashboard', () => {
    expect(shellChildren[0].redirectTo).toBe('dashboard');
    expect(routes.at(-1)?.redirectTo).toBe('dashboard');
  });
});
