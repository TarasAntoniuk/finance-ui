import { Routes } from '@angular/router';
import { Shell } from './layout/shell';
import { NAV_ITEMS } from './layout/navigation';

const DEFAULT_PATH = 'dashboard';

const pageRoutes: Routes = NAV_ITEMS.map((item) => ({
  path: item.path,
  title: item.label,
  loadComponent: () =>
    import('./features/coming-soon/coming-soon-page').then((m) => m.ComingSoonPage),
}));

export const routes: Routes = [
  {
    path: '',
    component: Shell,
    children: [{ path: '', pathMatch: 'full', redirectTo: DEFAULT_PATH }, ...pageRoutes],
  },
  { path: '**', redirectTo: DEFAULT_PATH },
];
