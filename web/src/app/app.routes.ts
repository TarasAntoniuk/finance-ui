import { Route, Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard, writerGuard } from './core/auth/auth.guards';
import {
  BANK_DOCUMENT_KIND,
  BankDocumentKind,
} from './features/banking/bank-documents/bank-document';
import { PAYMENTS, RECEIPTS } from './features/banking/bank-documents/bank-document-kinds';
import { INVOICE_KIND, InvoiceKind } from './features/invoices/invoice';
import { PURCHASE_INVOICES, SALES_INVOICES } from './features/invoices/invoice-kinds';
import { ACCOUNTING_POLICIES } from './features/reference-data/entities/accounting-policies';
import { BANKS } from './features/reference-data/entities/banks';
import { CONTRACTS } from './features/reference-data/entities/contracts';
import { COUNTERPARTIES } from './features/reference-data/entities/counterparties';
import { COUNTRIES } from './features/reference-data/entities/countries';
import { CURRENCIES } from './features/reference-data/entities/currencies';
import { EXCHANGE_RATES } from './features/reference-data/entities/exchange-rates';
import { ITEMS } from './features/reference-data/entities/items';
import { ORGANIZATIONS } from './features/reference-data/entities/organizations';
import { WAREHOUSES } from './features/reference-data/entities/warehouses';
import { ENTITY_CONFIG, EntityConfig } from './features/reference-data/entity/entity-config';
import {
  PAYABLES,
  RECEIVABLES,
  SETTLEMENT_SIDE,
  SettlementSide,
} from './features/settlements/settlement';
import { DEFAULT_ROUTE, NavPage, navPages } from './layout/navigation';
import { translate } from './core/i18n/translate';

type PageRoute = Pick<Route, 'loadComponent' | 'providers'>;

const bankDocuments = (kind: BankDocumentKind): PageRoute => ({
  loadComponent: () =>
    import('./features/banking/bank-documents/bank-documents-page').then(
      (m) => m.BankDocumentsPage,
    ),
  providers: [{ provide: BANK_DOCUMENT_KIND, useValue: kind }],
});

const invoicesPage = (kind: InvoiceKind): PageRoute => ({
  loadComponent: () => import('./features/invoices/invoices-page').then((m) => m.InvoicesPage),
  providers: [{ provide: INVOICE_KIND, useValue: kind }],
});

const counterpartyDebts = (side: SettlementSide): PageRoute => ({
  loadComponent: () =>
    import('./features/settlements/counterparty-debts-page').then((m) => m.CounterpartyDebtsPage),
  providers: [{ provide: SETTLEMENT_SIDE, useValue: side }],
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
  warehouses: entityPage(WAREHOUSES),
  'purchase-invoices': invoicesPage(PURCHASE_INVOICES),
  'sales-invoices': invoicesPage(SALES_INVOICES),
  'settlements/payables': counterpartyDebts(PAYABLES),
  'settlements/receivables': counterpartyDebts(RECEIVABLES),
  'settlements/balances': {
    loadComponent: () => import('./features/settlements/balances-page').then((m) => m.BalancesPage),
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
  'inventory/stock': {
    loadComponent: () =>
      import('./features/inventory/stock-on-hand-page').then((m) => m.StockOnHandPage),
  },
  'inventory/stock-balances': {
    loadComponent: () =>
      import('./features/inventory/stock-balances-page').then((m) => m.StockBalancesPage),
  },
  'inventory/stock-turnovers': {
    loadComponent: () =>
      import('./features/inventory/stock-turnovers-page').then((m) => m.StockTurnoversPage),
  },
  'purchase-orders': {
    loadComponent: () =>
      import('./features/purchase-orders/purchase-orders-page').then((m) => m.PurchaseOrdersPage),
  },
  'inventory/transfers': {
    loadComponent: () =>
      import('./features/inventory/transfers/transfers-page').then((m) => m.TransfersPage),
  },
  'inventory/stock-movements': {
    loadComponent: () =>
      import('./features/inventory/stock-movements-page').then((m) => m.StockMovementsPage),
  },
  'reports/account-turnovers': {
    loadComponent: () =>
      import('./features/reports/account-turnovers/account-turnovers-page').then(
        (m) => m.AccountTurnoversPage,
      ),
  },
};

const invoiceEditor = () =>
  import('./features/invoices/invoice-editor').then((m) => m.InvoiceEditor);

const openItemsPage = () =>
  import('./features/settlements/open-items-page').then((m) => m.OpenItemsPage);

/** `<kind>/new` for writers and `<kind>/:id` for everyone, both in the invoice editor. */
function invoiceEditorRoutes(kind: InvoiceKind): Route[] {
  const path = kind.route.slice(1);
  const providers = [{ provide: INVOICE_KIND, useValue: kind }];
  return [
    {
      path: `${path}/new`,
      title: kind.createTitle,
      canMatch: [writerGuard],
      loadComponent: invoiceEditor,
      providers,
    },
    { path: `${path}/:id`, title: kind.title, loadComponent: invoiceEditor, providers },
  ];
}

const transferEditor = () =>
  import('./features/inventory/transfers/transfer-editor').then((m) => m.TransferEditor);

function transferEditorRoutes(): Route[] {
  return [
    {
      path: 'inventory/transfers/new',
      title: translate('transfers.create'),
      canMatch: [writerGuard],
      loadComponent: transferEditor,
    },
    {
      path: 'inventory/transfers/:id',
      title: translate('transfers.title'),
      loadComponent: transferEditor,
    },
  ];
}

const purchaseOrderEditor = () =>
  import('./features/purchase-orders/purchase-order-editor').then((m) => m.PurchaseOrderEditor);

function purchaseOrderEditorRoutes(): Route[] {
  return [
    {
      path: 'purchase-orders/new',
      title: translate('purchaseOrders.create'),
      canMatch: [writerGuard],
      loadComponent: purchaseOrderEditor,
    },
    {
      path: 'purchase-orders/:id',
      title: translate('purchaseOrders.title'),
      loadComponent: purchaseOrderEditor,
    },
  ];
}

function openItemsRoute(side: SettlementSide): Route {
  return {
    path: `${side.route.slice(1)}/:counterpartyId`,
    title: translate('settlements.openItems'),
    loadComponent: openItemsPage,
    providers: [{ provide: SETTLEMENT_SIDE, useValue: side }],
  };
}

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
    title: translate('auth.signIn'),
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
      ...invoiceEditorRoutes(PURCHASE_INVOICES),
      ...invoiceEditorRoutes(SALES_INVOICES),
      ...transferEditorRoutes(),
      ...purchaseOrderEditorRoutes(),
      openItemsRoute(PAYABLES),
      openItemsRoute(RECEIVABLES),
      {
        path: 'reports/account-turnovers/:accountId',
        title: translate('reports.accountMovements'),
        loadComponent: () =>
          import('./features/reports/account-turnover-details/account-turnover-details-page').then(
            (m) => m.AccountTurnoverDetailsPage,
          ),
      },
    ],
  },
  { path: '**', redirectTo: DEFAULT_ROUTE },
];
