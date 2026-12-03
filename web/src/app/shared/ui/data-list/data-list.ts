import { translate } from '../../../core/i18n/translate';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChild, inject, input, output } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { Viewport } from '../../../core/layout/viewport';
import { StatusBadge } from '../status-badge/status-badge';
import { Column } from './column';
import { RowActions } from './row-actions';

const ACTIONS_COLUMN = 'actions';

/** Shows rows as a table on wide screens and as stacked cards on phones. */
@Component({
  selector: 'app-data-list',
  imports: [MatTableModule, MatProgressBarModule, NgTemplateOutlet, StatusBadge],
  templateUrl: './data-list.html',
  styleUrl: './data-list.scss',
})
export class DataList<T> {
  readonly items = input.required<readonly T[]>();
  readonly columns = input.required<readonly Column<T>[]>();
  readonly loading = input(false);
  readonly emptyMessage = input(translate('dataList.empty'));
  readonly rowSelected = output<T>();

  protected readonly isHandset = inject(Viewport).isHandset;
  protected readonly actions = contentChild(RowActions<T>);
  protected readonly desktopColumns = computed(() =>
    this.columns().filter((column) => column.desktop !== false),
  );
  protected readonly displayedColumns = computed(() => {
    const keys = this.desktopColumns().map((column) => column.key);
    return this.actions() ? [...keys, ACTIONS_COLUMN] : keys;
  });
  protected readonly cardTitle = computed(() => this.columnFor('title'));
  protected readonly cardSubtitle = computed(() => this.columnFor('subtitle'));
  protected readonly cardTrailing = computed(() => this.columnFor('trailing'));
  protected readonly cardStatus = computed(() => this.columnFor('status'));
  protected readonly actionsColumn = ACTIONS_COLUMN;

  protected select(row: T): void {
    this.rowSelected.emit(row);
  }

  private columnFor(role: Column<T>['role']): Column<T> | undefined {
    return this.columns().find((column) => column.role === role);
  }
}
