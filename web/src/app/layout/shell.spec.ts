import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { NAV_ITEMS } from './navigation';
import { Shell } from './shell';

function renderShell(isHandset: boolean): HTMLElement {
  const state: BreakpointState = { matches: isHandset, breakpoints: {} };
  TestBed.configureTestingModule({
    imports: [Shell],
    providers: [
      provideRouter([]),
      { provide: BreakpointObserver, useValue: { observe: () => of(state) } },
    ],
  });
  const fixture = TestBed.createComponent(Shell);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('Shell', () => {
  it('renders a link for every navigation item', () => {
    const links = renderShell(false).querySelectorAll('a[mat-list-item]');

    expect(links.length).toBe(NAV_ITEMS.length);
  });

  it('shows the menu button on handsets', () => {
    const button = renderShell(true).querySelector('button[aria-label="Open navigation"]');

    expect(button).not.toBeNull();
  });

  it('hides the menu button on wide screens', () => {
    const button = renderShell(false).querySelector('button[aria-label="Open navigation"]');

    expect(button).toBeNull();
  });
});
