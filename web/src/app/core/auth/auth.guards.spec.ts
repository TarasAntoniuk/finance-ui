import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { Observable, firstValueFrom, isObservable, of, throwError } from 'rxjs';
import { adminGuard, authGuard, guestGuard, writerGuard } from './auth.guards';
import { AuthService } from './auth.service';

interface AuthState {
  authenticated: boolean;
  expired: boolean;
  admin: boolean;
  writer: boolean;
  refresh: () => Observable<string>;
}

function setup(state: Partial<AuthState>): void {
  const full: AuthState = {
    authenticated: true,
    expired: false,
    admin: false,
    writer: true,
    refresh: () => of('token'),
    ...state,
  };
  TestBed.configureTestingModule({
    providers: [
      {
        provide: AuthService,
        useValue: {
          isAuthenticated: () => full.authenticated,
          isTokenExpired: () => full.expired,
          isAdmin: () => full.admin,
          canWrite: () => full.writer,
          refresh: full.refresh,
        },
      },
    ],
  });
}

async function resolve(result: unknown): Promise<unknown> {
  return isObservable(result) ? firstValueFrom(result) : result;
}

function serialize(result: unknown): string {
  return TestBed.inject(Router).serializeUrl(result as UrlTree);
}

const runAuthGuard = () => TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));

describe('authGuard', () => {
  it('lets a valid session through', async () => {
    setup({});

    expect(await resolve(runAuthGuard())).toBe(true);
  });

  it('sends an anonymous visitor to login', async () => {
    setup({ authenticated: false });

    expect(serialize(await resolve(runAuthGuard()))).toBe('/login');
  });

  it('renews an expired token before letting the user in', async () => {
    setup({ expired: true });

    expect(await resolve(runAuthGuard())).toBe(true);
  });

  it('explains an expired session when renewal fails', async () => {
    setup({ expired: true, refresh: () => throwError(() => new Error('rejected')) });

    expect(serialize(await resolve(runAuthGuard()))).toBe('/login?reason=session-expired');
  });
});

describe('guestGuard', () => {
  it('sends a signed-in user to the dashboard', () => {
    setup({});

    const result = TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));

    expect(serialize(result)).toBe('/dashboard');
  });

  it('shows the login page otherwise', () => {
    setup({ authenticated: false });

    expect(TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never))).toBe(true);
  });
});

describe('adminGuard', () => {
  it('matches for admins', () => {
    setup({ admin: true });

    expect(TestBed.runInInjectionContext(() => adminGuard({} as never, [], {} as never))).toBe(
      true,
    );
  });

  it('redirects everyone else to the dashboard', () => {
    setup({ admin: false });

    expect(
      serialize(TestBed.runInInjectionContext(() => adminGuard({} as never, [], {} as never))),
    ).toBe('/dashboard');
  });
});

describe('writerGuard', () => {
  it('matches for users who can write', () => {
    setup({ writer: true });

    expect(TestBed.runInInjectionContext(() => writerGuard({} as never, [], {} as never))).toBe(
      true,
    );
  });

  it('redirects read-only users to the dashboard', () => {
    setup({ writer: false });

    expect(
      serialize(TestBed.runInInjectionContext(() => writerGuard({} as never, [], {} as never))),
    ).toBe('/dashboard');
  });
});
