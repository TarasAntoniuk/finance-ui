import { Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Viewport } from '../../../core/layout/viewport';

/** Page title with a create action: a button on wide screens, a floating button on phones. */
@Component({
  selector: 'app-page-header',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <header class="page-header">
      <h1 class="page-header__title">{{ title() }}</h1>
      @if (createLabel() && !isHandset()) {
        <button mat-flat-button (click)="create.emit()">
          <mat-icon>add</mat-icon>
          {{ createLabel() }}
        </button>
      }
    </header>
    @if (createLabel() && isHandset()) {
      <button mat-fab class="fab" [attr.aria-label]="createLabel()" (click)="create.emit()">
        <mat-icon>add</mat-icon>
      </button>
    }
  `,
  styles: `
    .page-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }
    .page-header__title {
      margin: 0;
      font: var(--mat-sys-headline-small);
    }
    .fab {
      position: fixed;
      right: 16px;
      bottom: calc(16px + env(safe-area-inset-bottom));
      z-index: 3;
    }
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  /** Leave empty to hide the create action, e.g. for read-only roles. */
  readonly createLabel = input('');
  readonly create = output<void>();

  protected readonly isHandset = inject(Viewport).isHandset;
}
