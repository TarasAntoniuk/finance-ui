import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { EXPANDED_SECTIONS_KEY, NavTree } from './nav-tree';
import { NavNode } from './navigation';

const TREE: readonly NavNode[] = [
  { path: 'home', label: 'Home', icon: 'home' },
  {
    id: 'money',
    label: 'Money',
    icon: 'payments',
    children: [
      { path: 'banks', label: 'Banks', icon: 'account_balance' },
      {
        id: 'documents',
        label: 'Documents',
        icon: 'description',
        children: [{ path: 'payments', label: 'Payments', icon: 'north_east' }],
      },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: 'settings',
    children: [{ path: 'policies', label: 'Policies', icon: 'policy' }],
  },
];

const ROUTES = ['home', 'banks', 'payments', 'policies'].map((path) => ({
  path,
  children: [],
}));

async function renderTree(): Promise<ComponentFixture<NavTree>> {
  TestBed.configureTestingModule({ imports: [NavTree], providers: [provideRouter(ROUTES)] });
  const fixture = TestBed.createComponent(NavTree);
  fixture.componentRef.setInput('nodes', TREE);
  await fixture.whenStable();
  return fixture;
}

const element = (fixture: ComponentFixture<NavTree>) => fixture.nativeElement as HTMLElement;

const linkLabels = (fixture: ComponentFixture<NavTree>) =>
  [...element(fixture).querySelectorAll('a [matListItemTitle]')].map((title) =>
    title.textContent?.trim(),
  );

function section(fixture: ComponentFixture<NavTree>, label: string): HTMLButtonElement {
  const button = [...element(fixture).querySelectorAll<HTMLButtonElement>('button')].find(
    (candidate) => candidate.textContent?.includes(label),
  );
  if (!button) {
    throw new Error(`No section "${label}"`);
  }
  return button;
}

async function click(fixture: ComponentFixture<NavTree>, label: string): Promise<void> {
  section(fixture, label).click();
  await fixture.whenStable();
}

describe('NavTree', () => {
  beforeEach(() => localStorage.clear());

  it('starts with sections collapsed and top-level pages visible', async () => {
    const fixture = await renderTree();

    expect(linkLabels(fixture)).toEqual(['Home']);
    expect(section(fixture, 'Money').getAttribute('aria-expanded')).toBe('false');
  });

  it('opens nested levels one section at a time', async () => {
    const fixture = await renderTree();

    await click(fixture, 'Money');
    expect(linkLabels(fixture)).toEqual(['Home', 'Banks']);

    await click(fixture, 'Documents');
    expect(linkLabels(fixture)).toEqual(['Home', 'Banks', 'Payments']);
  });

  it('closes sibling sections when one opens', async () => {
    const fixture = await renderTree();

    await click(fixture, 'Money');
    await click(fixture, 'Settings');

    expect(linkLabels(fixture)).toEqual(['Home', 'Policies']);
  });

  it('collapses an open section on a second click', async () => {
    const fixture = await renderTree();

    await click(fixture, 'Settings');
    await click(fixture, 'Settings');

    expect(linkLabels(fixture)).toEqual(['Home']);
  });

  it('opens the sections leading to the current page', async () => {
    const fixture = await renderTree();

    await TestBed.inject(Router).navigateByUrl('/payments');
    await fixture.whenStable();

    expect(linkLabels(fixture)).toContain('Payments');
  });

  it('lets the section of the current page collapse', async () => {
    const fixture = await renderTree();
    await TestBed.inject(Router).navigateByUrl('/banks');
    await fixture.whenStable();

    await click(fixture, 'Money');

    expect(linkLabels(fixture)).toEqual(['Home']);
  });

  it('remembers open sections across visits', async () => {
    const first = await renderTree();
    await click(first, 'Settings');
    TestBed.resetTestingModule();

    const second = await renderTree();

    expect(JSON.parse(localStorage.getItem(EXPANDED_SECTIONS_KEY) ?? '[]')).toEqual(['settings']);
    expect(linkLabels(second)).toContain('Policies');
  });

  it('reports a page choice so the drawer can close on handsets', async () => {
    const fixture = await renderTree();
    const navigated = vi.fn();
    fixture.componentInstance.navigated.subscribe(navigated);

    element(fixture).querySelector('a')?.click();

    expect(navigated).toHaveBeenCalledOnce();
  });
});
