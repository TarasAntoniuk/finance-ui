export interface NavItem {
  readonly path: string;
  readonly label: string;
  readonly icon: string;
}

export interface NavGroup {
  readonly label: string;
  readonly adminOnly?: boolean;
  readonly items: readonly NavItem[];
}

export const NAVIGATION: readonly NavGroup[] = [
  {
    label: 'Overview',
    items: [{ path: 'dashboard', label: 'Dashboard', icon: 'space_dashboard' }],
  },
  {
    label: 'Banking',
    items: [
      { path: 'bank-payments', label: 'Payments', icon: 'north_east' },
      { path: 'bank-receipts', label: 'Receipts', icon: 'south_west' },
      { path: 'bank-accounts', label: 'Bank accounts', icon: 'account_balance_wallet' },
      { path: 'banks', label: 'Banks', icon: 'account_balance' },
    ],
  },
  {
    label: 'Reference data',
    items: [
      { path: 'counterparties', label: 'Counterparties', icon: 'groups' },
      { path: 'organizations', label: 'Organizations', icon: 'domain' },
      { path: 'currencies', label: 'Currencies', icon: 'payments' },
      { path: 'countries', label: 'Countries', icon: 'public' },
      { path: 'exchange-rates', label: 'Exchange rates', icon: 'currency_exchange' },
      { path: 'accounting-policies', label: 'Accounting policies', icon: 'policy' },
    ],
  },
  {
    label: 'Reports',
    items: [
      { path: 'reports/account-balances', label: 'Account balances', icon: 'savings' },
      { path: 'reports/account-turnovers', label: 'Account turnovers', icon: 'swap_vert' },
    ],
  },
  {
    label: 'Administration',
    adminOnly: true,
    items: [
      { path: 'admin/users', label: 'Users', icon: 'manage_accounts' },
      { path: 'admin/rate-sync', label: 'Rate sync', icon: 'sync' },
    ],
  },
];

export const DEFAULT_ROUTE = '/dashboard';
