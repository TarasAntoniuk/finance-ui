import { NgTemplateOutlet } from '@angular/common';
import { Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { TranslatePipe } from '../core/i18n/translate';
import { NavNode, NavSection, isSection, sectionsLeadingTo } from './navigation';

export const EXPANDED_SECTIONS_KEY = 'nav.expandedSections';

/**
 * Collapsible, multi-level navigation. Opening a section closes its siblings, the sections
 * leading to the current page open on every navigation, and the choice survives a reload.
 */
@Component({
  selector: 'app-nav-tree',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    MatListModule,
    MatIconModule,
    TranslatePipe,
  ],
  templateUrl: './nav-tree.html',
  styleUrl: './nav-tree.scss',
})
export class NavTree {
  readonly nodes = input.required<readonly NavNode[]>();
  readonly navigated = output<void>();

  private readonly router = inject(Router);
  private readonly expanded = signal<ReadonlySet<string>>(readExpandedSections());
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected readonly isSection = isSection;

  constructor() {
    effect(() => {
      const trail = sectionsLeadingTo(this.url(), this.nodes());
      untracked(() => this.expandAll(trail));
    });
    effect(() => writeExpandedSections(this.expanded()));
  }

  protected isExpanded(section: NavSection): boolean {
    return this.expanded().has(section.id);
  }

  protected toggle(section: NavSection, siblings: readonly NavNode[]): void {
    this.expanded.update((current) => {
      const next = new Set(current);
      if (next.delete(section.id)) {
        return next;
      }
      siblings.filter(isSection).forEach((sibling) => next.delete(sibling.id));
      return next.add(section.id);
    });
  }

  private expandAll(ids: readonly string[]): void {
    if (ids.every((id) => this.expanded().has(id))) {
      return;
    }
    this.expanded.update((current) => new Set([...current, ...ids]));
  }
}

function readExpandedSections(): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(EXPANDED_SECTIONS_KEY) ?? '[]');
    return new Set(Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeExpandedSections(ids: ReadonlySet<string>): void {
  try {
    localStorage.setItem(EXPANDED_SECTIONS_KEY, JSON.stringify([...ids]));
  } catch {
    // Storage may be unavailable (private mode, quota); the menu still works for this visit.
  }
}
