import { routes } from './app.routes';
import { adminGuard } from './core/auth/auth.guards';
import { NAVIGATION } from './layout/navigation';

describe('routes', () => {
  const shellRoute = routes.find((route) => route.path === '');
  const children = shellRoute?.children ?? [];

  it('registers a route for every navigation item', () => {
    const paths = children.map((route) => route.path);

    for (const item of NAVIGATION.flatMap((group) => group.items)) {
      expect(paths).toContain(item.path);
    }
  });

  it('protects the application behind authentication', () => {
    expect(shellRoute?.canActivate?.length).toBe(1);
  });

  it('restricts administration pages to admins', () => {
    const adminPaths = NAVIGATION.filter((group) => group.adminOnly).flatMap(
      (group) => group.items,
    );

    for (const item of adminPaths) {
      expect(children.find((route) => route.path === item.path)?.canMatch).toContain(adminGuard);
    }
  });

  it('exposes a login page and sends unknown paths to the dashboard', () => {
    expect(routes.some((route) => route.path === 'login')).toBe(true);
    expect(routes.at(-1)?.redirectTo).toBe('/dashboard');
  });
});
