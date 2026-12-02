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
  { path: 'dashboard', label: 'Dashboard', icon: 'space_dashboard' },
  {
    id: 'classifiers',
    label: 'General classifiers',
    icon: 'category',
    children: [
      { path: 'organizations', label: 'Organizations', icon: 'domain' },
      { path: 'counterparties', label: 'Counterparties', icon: 'groups' },
      { path: 'contracts', label: 'Contracts', icon: 'handshake' },
      { path: 'items', label: 'Items', icon: 'inventory_2' },
      { path: 'countries', label: 'Countries', icon: 'public' },
      {
        id: 'currencies',
        label: 'Currencies',
        icon: 'currency_exchange',
        children: [
          { path: 'currencies', label: 'Currencies', icon: 'payments' },
          { path: 'exchange-rates', label: 'Exchange rates', icon: 'trending_up' },
        ],
      },
    ],
  },
  {
    id: 'banking',
    label: 'Banking',
    icon: 'account_balance',
    children: [
      { path: 'banks', label: 'Banks', icon: 'account_balance' },
      { path: 'bank-accounts', label: 'Bank accounts', icon: 'account_balance_wallet' },
      {
        id: 'banking-documents',
        label: 'Banking documents',
        icon: 'description',
        children: [
          { path: 'bank-payments', label: 'Payments', icon: 'north_east' },
          { path: 'bank-receipts', label: 'Receipts', icon: 'south_west' },
        ],
      },
      {
        id: 'banking-reports',
        label: 'Banking reports',
        icon: 'bar_chart',
        children: [
          { path: 'reports/account-balances', label: 'Account balances', icon: 'savings' },
          { path: 'reports/account-turnovers', label: 'Account turnovers', icon: 'swap_vert' },
        ],
      },
    ],
  },
  {
    id: 'purchases',
    label: 'Purchases',
    icon: 'shopping_cart',
    children: [{ path: 'purchase-invoices', label: 'Purchase invoices', icon: 'receipt_long' }],
  },
  {
    id: 'sales',
    label: 'Sales',
    icon: 'storefront',
    children: [{ path: 'sales-invoices', label: 'Sales invoices', icon: 'request_page' }],
  },
  {
    id: 'settlements',
    label: 'Settlements',
    icon: 'account_tree',
    children: [
      { path: 'settlements/payables', label: 'Payables', icon: 'call_made' },
      { path: 'settlements/receivables', label: 'Receivables', icon: 'call_received' },
      { path: 'settlements/balances', label: 'Balances by contract', icon: 'balance' },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    icon: 'admin_panel_settings',
    adminOnly: true,
    children: [
      { path: 'admin/users', label: 'Users', icon: 'manage_accounts' },
      { path: 'admin/rate-sync', label: 'Rate sync', icon: 'sync' },
    ],
  },
  {
    id: 'configuration',
    label: 'Configuration',
    icon: 'settings',
    children: [{ path: 'accounting-policies', label: 'Accounting policies', icon: 'policy' }],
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
