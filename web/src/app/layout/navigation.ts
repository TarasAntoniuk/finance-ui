import { translate } from '../core/i18n/translate';

export interface NavItem {
  readonly path: string;
  readonly label: string;
  readonly icon: string;
}

export interface NavSection {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly adminOnly?: boolean;
  readonly children: readonly NavNode[];
}

export type NavNode = NavItem | NavSection;

export interface NavPage extends NavItem {
  readonly adminOnly: boolean;
}

export const isSection = (node: NavNode): node is NavSection => 'children' in node;

export const NAVIGATION: readonly NavNode[] = [
  { path: 'dashboard', label: translate('nav.dashboard'), icon: 'space_dashboard' },
  {
    id: 'classifiers',
    label: translate('nav.classifiers'),
    icon: 'category',
    children: [
      { path: 'organizations', label: translate('nav.organizations'), icon: 'domain' },
      { path: 'counterparties', label: translate('nav.counterparties'), icon: 'groups' },
      { path: 'contracts', label: translate('nav.contracts'), icon: 'handshake' },
      { path: 'items', label: translate('nav.items'), icon: 'inventory_2' },
      { path: 'countries', label: translate('nav.countries'), icon: 'public' },
      {
        id: 'currencies',
        label: translate('nav.currencySection'),
        icon: 'currency_exchange',
        children: [
          { path: 'currencies', label: translate('nav.currencies'), icon: 'payments' },
          { path: 'exchange-rates', label: translate('nav.exchangeRates'), icon: 'trending_up' },
        ],
      },
    ],
  },
  {
    id: 'banking',
    label: translate('nav.banking'),
    icon: 'account_balance',
    children: [
      { path: 'banks', label: translate('nav.banks'), icon: 'account_balance' },
      {
        path: 'bank-accounts',
        label: translate('nav.bankAccounts'),
        icon: 'account_balance_wallet',
      },
      {
        id: 'banking-documents',
        label: translate('nav.bankingDocuments'),
        icon: 'description',
        children: [
          { path: 'bank-payments', label: translate('nav.bankPayments'), icon: 'north_east' },
          { path: 'bank-receipts', label: translate('nav.bankReceipts'), icon: 'south_west' },
        ],
      },
      {
        id: 'banking-reports',
        label: translate('nav.bankingReports'),
        icon: 'bar_chart',
        children: [
          {
            path: 'reports/account-balances',
            label: translate('nav.accountBalances'),
            icon: 'savings',
          },
          {
            path: 'reports/account-turnovers',
            label: translate('nav.accountTurnovers'),
            icon: 'swap_vert',
          },
        ],
      },
    ],
  },
  {
    id: 'purchases',
    label: translate('nav.purchases'),
    icon: 'shopping_cart',
    children: [
      { path: 'purchase-orders', label: translate('nav.purchaseOrders'), icon: 'local_shipping' },
      { path: 'purchase-invoices', label: translate('nav.purchaseInvoices'), icon: 'receipt_long' },
    ],
  },
  {
    id: 'sales',
    label: translate('nav.sales'),
    icon: 'storefront',
    children: [
      { path: 'sales-invoices', label: translate('nav.salesInvoices'), icon: 'request_page' },
    ],
  },
  {
    id: 'inventory',
    label: translate('nav.inventory'),
    icon: 'warehouse',
    children: [
      { path: 'warehouses', label: translate('nav.warehouses'), icon: 'warehouse' },
      { path: 'inventory/stock', label: translate('nav.stockOnHand'), icon: 'inventory_2' },
      { path: 'inventory/transfers', label: translate('nav.stockTransfers'), icon: 'move_down' },
      {
        id: 'inventory-reports',
        label: translate('nav.inventoryReports'),
        icon: 'bar_chart',
        children: [
          {
            path: 'inventory/stock-balances',
            label: translate('nav.stockBalances'),
            icon: 'inventory',
          },
          {
            path: 'inventory/stock-turnovers',
            label: translate('nav.stockTurnovers'),
            icon: 'move_down',
          },
          {
            path: 'inventory/stock-movements',
            label: translate('nav.stockMovements'),
            icon: 'receipt_long',
          },
        ],
      },
    ],
  },
  {
    id: 'settlements',
    label: translate('nav.settlements'),
    icon: 'account_tree',
    children: [
      { path: 'settlements/payables', label: translate('nav.payables'), icon: 'call_made' },
      {
        path: 'settlements/receivables',
        label: translate('nav.receivables'),
        icon: 'call_received',
      },
      { path: 'settlements/balances', label: translate('nav.settlementBalances'), icon: 'balance' },
    ],
  },
  {
    id: 'administration',
    label: translate('nav.administration'),
    icon: 'admin_panel_settings',
    adminOnly: true,
    children: [
      { path: 'admin/users', label: translate('nav.users'), icon: 'manage_accounts' },
      { path: 'admin/rate-sync', label: translate('nav.rateSync'), icon: 'sync' },
    ],
  },
  {
    id: 'configuration',
    label: translate('nav.configuration'),
    icon: 'settings',
    children: [
      { path: 'accounting-policies', label: translate('nav.accountingPolicies'), icon: 'policy' },
    ],
  },
];

export const DEFAULT_ROUTE = '/dashboard';

export function navPages(nodes: readonly NavNode[] = NAVIGATION, adminOnly = false): NavPage[] {
  return nodes.flatMap((node) =>
    isSection(node)
      ? navPages(node.children, adminOnly || node.adminOnly === true)
      : [{ ...node, adminOnly }],
  );
}

export function visibleNavigation(nodes: readonly NavNode[], isAdmin: boolean): NavNode[] {
  return nodes
    .filter((node) => isAdmin || !isSection(node) || !node.adminOnly)
    .map((node) =>
      isSection(node) ? { ...node, children: visibleNavigation(node.children, isAdmin) } : node,
    );
}

/** Ids of the sections that lead to the page serving `url`, outermost first. */
export function sectionsLeadingTo(url: string, nodes: readonly NavNode[] = NAVIGATION): string[] {
  const section = nodes
    .filter(isSection)
    .find((candidate) => navPages(candidate.children).some((page) => servesUrl(page, url)));
  return section ? [section.id, ...sectionsLeadingTo(url, section.children)] : [];
}

function servesUrl(item: NavItem, url: string): boolean {
  const path = url.split(/[?#]/)[0].replace(/^\//, '');
  return path === item.path || path.startsWith(`${item.path}/`);
}
