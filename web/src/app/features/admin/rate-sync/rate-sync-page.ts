import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { firstValueFrom } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Notifier } from '../../../core/errors/notifier';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { RateSyncApi, SyncScope } from './rate-sync.api';

interface SyncOption {
  readonly scope: SyncScope;
  readonly title: string;
  readonly description: string;
  readonly action: string;
}

export const SYNC_OPTIONS: readonly SyncOption[] = [
  {
    scope: 'daily',
    title: "Today's rates",
    description:
      'Fetches the latest reference rates from the European Central Bank. Runs automatically every day at 16:05 CET.',
    action: 'Sync today',
  },
  {
    scope: 'history',
    title: 'Full history',
    description:
      'Re-reads every rate the ECB has published since 1999. Takes a while; existing rates are kept.',
    action: 'Sync history',
  },
];

@Component({
  selector: 'app-rate-sync-page',
  imports: [PageHeader, MatButtonModule, MatProgressSpinnerModule],
  template: `
    <app-page-header title="Exchange rate sync" />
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
        title: 'Sync the full history?',
        message: option.description,
        confirmLabel: 'Start',
      });
      if (!confirmed) {
        return;
      }
    }
    this.running.set(option.scope);
    try {
      const result = await firstValueFrom(this.api.sync(option.scope));
      this.notifier.success(`ECB sync finished: ${result.saved} new rates saved`);
    } catch (error) {
      this.actions.report(error);
    } finally {
      this.running.set(null);
    }
  }
}
