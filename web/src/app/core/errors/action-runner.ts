import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { errorMessage } from './error-message';
import { Notifier } from './notifier';

/** Runs a user action against the API and reports the outcome as a toast. */
@Injectable({ providedIn: 'root' })
export class ActionRunner {
  private readonly notifier = inject(Notifier);

  async run(action: Observable<unknown>, successMessage: string): Promise<boolean> {
    try {
      await firstValueFrom(action, { defaultValue: null });
      this.notifier.success(successMessage);
      return true;
    } catch (error) {
      this.report(error);
      return false;
    }
  }

  report(error: unknown): void {
    const message = errorMessage(error);
    if (message) {
      this.notifier.error(message);
    }
  }
}
