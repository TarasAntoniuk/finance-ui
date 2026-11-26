import { Route, Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/auth/auth.guards';
import { DEFAULT_ROUTE, NAVIGATION, NavGroup } from './layout/navigation';

type PageLoader = NonNullable<Route['loadComponent']>;

const comingSoon: PageLoader = () =>
  import('./features/coming-soon/coming-soon-page').then((m) => m.ComingSoonPage);

const PAGES: Readonly<Record<string, PageLoader>> = {
  'bank-payments': () =>
    import('./features/banking/bank-payments/bank-payments-page').then((m) => m.BankPaymentsPage),
};

function pageRoutes(group: NavGroup): Route[] {
  return group.items.map((item) => ({
    path: item.path,
    title: item.label,
    canMatch: group.adminOnly ? [adminGuard] : [],
    loadComponent: PAGES[item.path] ?? comingSoon,
  }));
}

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: '',
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: DEFAULT_ROUTE },
      ...NAVIGATION.flatMap(pageRoutes),
    ],
  },
  { path: '**', redirectTo: DEFAULT_ROUTE },
];
