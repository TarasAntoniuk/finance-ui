import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { DEFAULT_ROUTE } from '../../layout/navigation';
import { LOGIN_ROUTE, SESSION_EXPIRED_REASON } from './auth-paths';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return router.createUrlTree([LOGIN_ROUTE]);
  }
  if (!auth.isTokenExpired()) {
    return true;
  }
  return auth.refresh().pipe(
    map(() => true),
    catchError(() =>
      of(router.createUrlTree([LOGIN_ROUTE], { queryParams: { reason: SESSION_EXPIRED_REASON } })),
    ),
  );
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() && !auth.isTokenExpired()
    ? inject(Router).createUrlTree([DEFAULT_ROUTE])
    : true;
};

export const adminGuard: CanMatchFn = () =>
  inject(AuthService).isAdmin() || inject(Router).createUrlTree([DEFAULT_ROUTE]);

export const writerGuard: CanMatchFn = () =>
  inject(AuthService).canWrite() || inject(Router).createUrlTree([DEFAULT_ROUTE]);
