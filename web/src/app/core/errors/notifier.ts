import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

const ERROR_DURATION_MS = 6000;
const SUCCESS_DURATION_MS = 3000;
const DISMISS_LABEL = 'Close';

@Injectable({ providedIn: 'root' })
export class Notifier {
  private readonly snackBar = inject(MatSnackBar);

  error(message: string): void {
    this.snackBar.open(message, DISMISS_LABEL, {
      duration: ERROR_DURATION_MS,
      panelClass: 'notifier--error',
    });
  }

  success(message: string): void {
    this.snackBar.open(message, DISMISS_LABEL, { duration: SUCCESS_DURATION_MS });
  }
}
