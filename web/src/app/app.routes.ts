import { Route, Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard, writerGuard } from './core/auth/auth.guards';
import {
  BANK_DOCUMENT_KIND,
  BankDocumentKind,
} from './features/banking/bank-documents/bank-document';
import { PAYMENTS, RECEIPTS } from './features/banking/bank-documents/bank-document-kinds';
import { ACCOUNTING_POLICIES } from './features/reference-data/entities/accounting-policies';
import { BANKS } from './features/reference-data/entities/banks';
import { CONTRACTS } from './features/reference-data/entities/contracts';
import { COUNTERPARTIES } from './features/reference-data/entities/counterparties';
import { COUNTRIES } from './features/reference-data/entities/countries';
import { CURRENCIES } from './features/reference-data/entities/currencies';
import { EXCHANGE_RATES } from './features/reference-data/entities/exchange-rates';
import { ITEMS } from './features/reference-data/entities/items';
import { ORGANIZATIONS } from './features/reference-data/entities/organizations';
import { ENTITY_CONFIG, EntityConfig } from './features/reference-data/entity/entity-config';
import { DEFAULT_ROUTE, NavPage, navPages } from './layout/navigation';

type PageRoute = Pick<Route, 'loadComponent' | 'providers'>;

const bankDocuments = (kind: BankDocumentKind): PageRoute => ({
  loadComponent: () =>
    import('./features/banking/bank-documents/bank-documents-page').then(
      (m) => m.BankDocumentsPage,
    ),
  providers: [{ provide: BANK_DOCUMENT_KIND, useValue: kind }],
});

const entityPage = (config: EntityConfig): PageRoute => ({
  loadComponent: () =>
    import('./features/reference-data/entity/entity-page').then((m) => m.EntityPage),
  providers: [{ provide: ENTITY_CONFIG, useValue: config }],
});

const PAGES: Readonly<Record<string, PageRoute>> = {
  'bank-payments': bankDocuments(PAYMENTS),
  'bank-receipts': bankDocuments(RECEIPTS),
  'bank-accounts': {
    loadComponent: () =>
      import('./features/banking/bank-accounts/bank-accounts-page').then((m) => m.BankAccountsPage),
  },
  counterparties: entityPage(COUNTERPARTIES),
  contracts: entityPage(CONTRACTS),
  organizations: entityPage(ORGANIZATIONS),
  currencies: entityPage(CURRENCIES),
  countries: entityPage(COUNTRIES),
  'exchange-rates': entityPage(EXCHANGE_RATES),
  'accounting-policies': entityPage(ACCOUNTING_POLICIES),
  banks: entityPage(BANKS),
  items: entityPage(ITEMS),
  'purchase-invoices': {
    loadComponent: () =>
      import('./features/purchases/purchase-invoices/purchase-invoices-page').then(
        (m) => m.PurchaseInvoicesPage,
      ),
  },
  'settlements/payables': {
    loadComponent: () =>
      import('./features/purchases/settlements/payables-page').then((m) => m.PayablesPage),
  },
  'settlements/balances': {
    loadComponent: () =>
      import('./features/purchases/settlements/balances-page').then((m) => m.BalancesPage),
  },
  'admin/users': {
    loadComponent: () => import('./features/admin/users/users-page').then((m) => m.UsersPage),
  },
  'admin/rate-sync': {
    loadComponent: () =>
      import('./features/admin/rate-sync/rate-sync-page').then((m) => m.RateSyncPage),
  },
  dashboard: {
    loadComponent: () => import('./features/dashboard/dashboard-page').then((m) => m.DashboardPage),
  },
  'reports/account-balances': {
    loadComponent: () =>
      import('./features/reports/account-balances/account-balances-page').then(
        (m) => m.AccountBalancesPage,
      ),
  },
  'reports/account-turnovers': {
    loadComponent: () =>
      import('./features/reports/account-turnovers/account-turnovers-page').then(
        (m) => m.AccountTurnoversPage,
      ),
  },
};

const invoiceEditor = () =>
  import('./features/purchases/purchase-invoices/purchase-invoice-editor').then(
    (m) => m.PurchaseInvoiceEditor,
  );

function pageFor(path: string): PageRoute {
  const page = PAGES[path];
  if (!page) {
    throw new Error(`Navigation item "${path}" has no page`);
  }
  return page;
}

function pageRoute(page: NavPage): Route {
  return {
    path: page.path,
    title: page.label,
    canMatch: page.adminOnly ? [adminGuard] : [],
    ...pageFor(page.path),
  };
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
      ...navPages().map(pageRoute),
      {
        path: 'purchase-invoices/new',
        title: 'New purchase invoice',
        canMatch: [writerGuard],
        loadComponent: invoiceEditor,
      },
      {
        path: 'purchase-invoices/:id',
        title: 'Purchase invoice',
        loadComponent: invoiceEditor,
      },
      {
        path: 'settlements/payables/:counterpartyId',
        title: 'Open items',
        loadComponent: () =>
          import('./features/purchases/settlements/open-items-page').then((m) => m.OpenItemsPage),
      },
      {
        path: 'reports/account-turnovers/:accountId',
        title: 'Account movements',
        loadComponent: () =>
          import('./features/reports/account-turnover-details/account-turnover-details-page').then(
            (m) => m.AccountTurnoverDetailsPage,
          ),
      },
    ],
  },
  { path: '**', redirectTo: DEFAULT_ROUTE },
];
