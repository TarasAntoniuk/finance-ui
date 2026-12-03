import { Injectable, Injector, inject } from '@angular/core';
import type { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';
import { translate } from '../i18n/translate';

const ERROR_DURATION_MS = 6000;
const SUCCESS_DURATION_MS = 3000;
const DISMISS_LABEL = translate('common.close');

/**
 * Shows toasts. The snack bar is imported on first use so Material stays out of the
 * initial bundle, which this service joins through the HTTP interceptors.
 */
@Injectable({ providedIn: 'root' })
export class Notifier {
  private readonly injector = inject(Injector);
  private snackBar: Promise<MatSnackBar> | null = null;

  error(message: string): void {
    void this.open(message, { duration: ERROR_DURATION_MS, panelClass: 'notifier--error' });
  }

  success(message: string): void {
    void this.open(message, { duration: SUCCESS_DURATION_MS });
  }

  private async open(message: string, config: MatSnackBarConfig): Promise<void> {
    this.snackBar ??= import('@angular/material/snack-bar').then((module) =>
      this.injector.get(module.MatSnackBar),
    );
    (await this.snackBar).open(message, DISMISS_LABEL, config);
  }
}
