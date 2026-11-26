import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Observable, catchError, finalize, firstValueFrom, of, switchMap } from 'rxjs';
import { Counterparty, DEFAULT_PAGE_SIZE, Page } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Notifier } from '../../../core/errors/notifier';
import { Viewport } from '../../../core/layout/viewport';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { RowActions } from '../../../shared/ui/data-list/row-actions';
import { formDialogSize } from '../../../shared/ui/dialog-size';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { CounterpartiesApi } from './counterparties.api';
import { CounterpartyFormData, CounterpartyFormDialog } from './counterparty-form-dialog';
import { COUNTERPARTY_TYPES } from './counterparty-types';

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const EMPTY_PAGE: Page<Counterparty> = {
  content: [],
  metadata: { currentPage: 0, totalPages: 0, pageSize: DEFAULT_PAGE_SIZE, totalElements: 0 },
};

export const COUNTERPARTY_COLUMNS: readonly Column<Counterparty>[] = [
  { key: 'name', header: 'Name', value: (counterparty) => counterparty.name, role: 'title' },
  { key: 'code', header: 'Code', value: (counterparty) => counterparty.code },
  {
    key: 'type',
    header: 'Type',
    value: (counterparty) => COUNTERPARTY_TYPES[counterparty.type],
    role: 'subtitle',
  },
  { key: 'country', header: 'Country', value: (counterparty) => counterparty.country?.name ?? '—' },
  { key: 'tax', header: 'Tax number', value: (counterparty) => counterparty.taxNumber ?? '—' },
  {
    key: 'status',
    header: 'Status',
    value: (counterparty) => (counterparty.isActive === false ? 'INACTIVE' : 'ACTIVE'),
    role: 'status',
  },
];

interface ListQuery {
  readonly page: number;
  readonly size: number;
  readonly version: number;
}

@Component({
  selector: 'app-counterparties-page',
  imports: [
    DataList,
    RowActions,
    PageHeader,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
  ],
  templateUrl: './counterparties-page.html',
  styles: `
    mat-paginator {
      background: transparent;
    }
  `,
})
export class CounterpartiesPage {
  private readonly api = inject(CounterpartiesApi);
  private readonly dialog = inject(MatDialog);
  private readonly confirmation = inject(Confirmation);
  private readonly notifier = inject(Notifier);
  private readonly actions = inject(ActionRunner);
  private readonly auth = inject(AuthService);

  protected readonly canWrite = this.auth.canWrite;
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly isHandset = inject(Viewport).isHandset;
  protected readonly createLabel = computed(() => (this.canWrite() ? 'New counterparty' : ''));
  protected readonly columns = COUNTERPARTY_COLUMNS;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;

  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  protected readonly loading = signal(false);
  private readonly version = signal(0);

  private readonly query = computed<ListQuery>(() => ({
    page: this.pageIndex(),
    size: this.pageSize(),
    version: this.version(),
  }));
  protected readonly page = toSignal(
    toObservable(this.query).pipe(switchMap((query) => this.load(query))),
    { initialValue: EMPTY_PAGE },
  );
  protected readonly counterparties = computed(() => this.page().content);

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected async create(): Promise<void> {
    await this.openForm({});
  }

  protected async edit(counterparty: Counterparty): Promise<void> {
    await this.openForm({ counterparty });
  }

  protected async toggleActive(counterparty: Counterparty): Promise<void> {
    const active = counterparty.isActive !== false;
    const action = active
      ? this.api.deactivate(counterparty.id)
      : this.api.activate(counterparty.id);
    await this.run(action, active ? 'Counterparty deactivated' : 'Counterparty activated');
  }

  protected async remove(counterparty: Counterparty): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: 'Delete counterparty?',
      message: `${counterparty.name} is removed permanently. Counterparties used by documents cannot be deleted.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (confirmed) {
      await this.run(this.api.delete(counterparty.id), 'Counterparty deleted');
    }
  }

  private async openForm(data: CounterpartyFormData): Promise<void> {
    if (!this.canWrite()) {
      return;
    }
    const reference = this.dialog.open<CounterpartyFormDialog, CounterpartyFormData, Counterparty>(
      CounterpartyFormDialog,
      { data, ...formDialogSize(this.isHandset()) },
    );
    if (await firstValueFrom(reference.afterClosed())) {
      this.notifier.success(data.counterparty ? 'Counterparty saved' : 'Counterparty created');
      this.reload();
    }
  }

  private async run(action: Observable<unknown>, successMessage: string): Promise<void> {
    if (await this.actions.run(action, successMessage)) {
      this.reload();
    }
  }

  private reload(): void {
    this.version.update((version) => version + 1);
  }

  private load(query: ListQuery): Observable<Page<Counterparty>> {
    this.loading.set(true);
    return this.api.list({ page: query.page, size: query.size }).pipe(
      catchError((error: unknown) => {
        this.actions.report(error);
        return of(EMPTY_PAGE);
      }),
      finalize(() => this.loading.set(false)),
    );
  }
}
