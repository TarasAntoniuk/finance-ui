import { Component, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Observable, finalize } from 'rxjs';
import { ActionRunner } from '../../core/errors/action-runner';
import { TranslatePipe } from '../../core/i18n/translate';
import { FileSaver } from '../../shared/download/file-saver';

/** Downloads the report on screen as a CSV file. */
@Component({
  selector: 'app-csv-export-button',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
  template: `
    <button mat-stroked-button type="button" [disabled]="disabled() || busy()" (click)="export()">
      <mat-icon>download</mat-icon>
      {{ 'inventory.exportCsv' | translate }}
    </button>
  `,
})
export class CsvExportButton {
  readonly file = input.required<() => Observable<Blob>>();
  readonly fileName = input.required<string>();
  readonly disabled = input(false);

  private readonly saver = inject(FileSaver);
  private readonly actions = inject(ActionRunner);

  protected readonly busy = signal(false);

  protected export(): void {
    this.busy.set(true);
    const fileName = this.fileName();
    this.file()()
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (content) => this.saver.save(content, fileName),
        error: (error: unknown) => this.actions.report(error),
      });
  }
}
