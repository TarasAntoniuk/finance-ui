import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { NAVIGATION, isSection } from './navigation';
import { Shell } from './shell';

interface ShellOptions {
  readonly handset?: boolean;
  readonly admin?: boolean;
}

function renderShell({ handset = false, admin = false }: ShellOptions = {}): HTMLElement {
  const state: BreakpointState = { matches: handset, breakpoints: {} };
  TestBed.configureTestingModule({
    imports: [Shell],
    providers: [
      provideRouter([]),
      { provide: BreakpointObserver, useValue: { observe: () => of(state) } },
      {
        provide: AuthService,
        useValue: {
          currentUser: signal({ email: 'a@b.c', role: admin ? 'ADMIN' : 'USER' }),
          isAdmin: signal(admin),
          logout: vi.fn(),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(Shell);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const topLevelSections = (adminIncluded: boolean) =>
  NAVIGATION.filter(isSection).filter((section) => adminIncluded || !section.adminOnly).length;

const SECTION_SELECTOR = '.nav-tree__section';

describe('Shell', () => {
  it('shows every top-level section to an admin', () => {
    const sections = renderShell({ admin: true }).querySelectorAll(SECTION_SELECTOR);

    expect(sections.length).toBe(topLevelSections(true));
  });

  it('hides the administration section from other roles', () => {
    const element = renderShell({ admin: false });

    expect(element.querySelectorAll(SECTION_SELECTOR).length).toBe(topLevelSections(false));
    expect(element.textContent).not.toContain('Administration');
  });

  it('shows the menu button on handsets only', () => {
    const selector = 'button[aria-label="Open navigation"]';

    expect(renderShell({ handset: true }).querySelector(selector)).not.toBeNull();
    TestBed.resetTestingModule();
    expect(renderShell({ handset: false }).querySelector(selector)).toBeNull();
  });

  it('offers an account menu', () => {
    expect(renderShell().querySelector('button[aria-label="Account"]')).not.toBeNull();
  });
});
