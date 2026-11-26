import { Route, Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/auth/auth.guards';
import {
  BANK_DOCUMENT_KIND,
  BankDocumentKind,
} from './features/banking/bank-documents/bank-document';
import { PAYMENTS, RECEIPTS } from './features/banking/bank-documents/bank-document-kinds';
import { DEFAULT_ROUTE, NAVIGATION, NavGroup } from './layout/navigation';

type PageRoute = Pick<Route, 'loadComponent' | 'providers'>;

const comingSoon: PageRoute = {
  loadComponent: () =>
    import('./features/coming-soon/coming-soon-page').then((m) => m.ComingSoonPage),
};

const bankDocuments = (kind: BankDocumentKind): PageRoute => ({
  loadComponent: () =>
    import('./features/banking/bank-documents/bank-documents-page').then(
      (m) => m.BankDocumentsPage,
    ),
  providers: [{ provide: BANK_DOCUMENT_KIND, useValue: kind }],
});

const PAGES: Readonly<Record<string, PageRoute>> = {
  'bank-payments': bankDocuments(PAYMENTS),
  'bank-receipts': bankDocuments(RECEIPTS),
  'bank-accounts': {
    loadComponent: () =>
      import('./features/banking/bank-accounts/bank-accounts-page').then((m) => m.BankAccountsPage),
  },
  counterparties: {
    loadComponent: () =>
      import('./features/reference-data/counterparties/counterparties-page').then(
        (m) => m.CounterpartiesPage,
      ),
  },
};

function pageRoutes(group: NavGroup): Route[] {
  return group.items.map((item) => ({
    path: item.path,
    title: item.label,
    canMatch: group.adminOnly ? [adminGuard] : [],
    ...(PAGES[item.path] ?? comingSoon),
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
