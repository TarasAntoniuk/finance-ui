import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { firstValueFrom } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Notifier } from '../../../core/errors/notifier';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { RateSyncApi, SyncScope } from './rate-sync.api';
import { TranslatePipe, translate, translatePlural } from '../../../core/i18n/translate';

interface SyncOption {
  readonly scope: SyncScope;
  readonly title: string;
  readonly description: string;
  readonly action: string;
}

export const SYNC_OPTIONS: readonly SyncOption[] = [
  {
    scope: 'daily',
    title: translate('admin.rateSync.dailyTitle'),
    description: translate('admin.rateSync.dailyDescription'),
    action: translate('admin.rateSync.dailyAction'),
  },
  {
    scope: 'history',
    title: translate('admin.rateSync.historyTitle'),
    description: translate('admin.rateSync.historyDescription'),
    action: translate('admin.rateSync.historyAction'),
  },
];

@Component({
  selector: 'app-rate-sync-page',
  imports: [PageHeader, MatButtonModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <app-page-header [title]="'admin.rateSync.title' | translate" />
    <div class="options">
      @for (option of options; track option.scope) {
        <section class="option">
          <h2>{{ option.title }}</h2>
          <p>{{ option.description }}</p>
          <button mat-flat-button [disabled]="running() !== null" (click)="sync(option)">
            @if (running() === option.scope) {
              <mat-spinner diameter="20" />
            } @else {
              {{ option.action }}
            }
          </button>
        </section>
      }
    </div>
  `,
  styles: `
    .options {
      display: grid;
      gap: 16px;
      @media (min-width: 960px) {
        grid-template-columns: 1fr 1fr;
      }
    }
    .option {
      padding: 20px;
      border-radius: 16px;
      border: 1px solid var(--mat-sys-outline-variant);
      background: var(--mat-sys-surface-container-lowest);
    }
    h2 {
      margin: 0 0 8px;
      font: var(--mat-sys-title-medium);
    }
    p {
      margin: 0 0 16px;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class RateSyncPage {
  private readonly api = inject(RateSyncApi);
  private readonly notifier = inject(Notifier);
  private readonly actions = inject(ActionRunner);
  private readonly confirmation = inject(Confirmation);

  protected readonly options = SYNC_OPTIONS;
  protected readonly running = signal<SyncScope | null>(null);

  protected async sync(option: SyncOption): Promise<void> {
    if (option.scope === 'history') {
      const confirmed = await this.confirmation.ask({
        title: translate('admin.rateSync.confirmHistory'),
        message: option.description,
        confirmLabel: translate('admin.rateSync.start'),
      });
      if (!confirmed) {
        return;
      }
    }
    this.running.set(option.scope);
    try {
      const result = await firstValueFrom(this.api.sync(option.scope));
      this.notifier.success(translatePlural('admin.rateSync.finished', result.saved));
    } catch (error) {
      this.actions.report(error);
    } finally {
      this.running.set(null);
    }
  }
}
