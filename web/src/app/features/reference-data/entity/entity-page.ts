import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import {
  Observable,
  catchError,
  debounceTime,
  distinctUntilChanged,
  finalize,
  firstValueFrom,
  map,
  of,
  switchMap,
} from 'rxjs';
import { DEFAULT_PAGE_SIZE, Page } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Notifier } from '../../../core/errors/notifier';
import { Viewport } from '../../../core/layout/viewport';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { slicePage } from '../../../shared/ui/data-list/local-page';
import { RowActions } from '../../../shared/ui/data-list/row-actions';
import { formDialogSize } from '../../../shared/ui/dialog-size';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { Entity, ENTITY_CONFIG, Permission } from './entity-config';
import { EntityFormData, EntityFormDialog } from './entity-form-dialog';
import { EntityApi } from './entity.api';
import { TranslatePipe, translate } from '../../../core/i18n/translate';

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const SEARCH_DEBOUNCE_MS = 300;
const EMPTY_PAGE: Page<Entity> = {
  content: [],
  metadata: { currentPage: 0, totalPages: 0, pageSize: DEFAULT_PAGE_SIZE, totalElements: 0 },
};

interface ListQuery {
  readonly page: number;
  readonly size: number;
  readonly date: string;
  readonly search: string;
  readonly activeOnly: boolean;
  readonly version: number;
}

/** List page for one reference-data resource, configured by the route through ENTITY_CONFIG. */
@Component({
  selector: 'app-entity-page',
  imports: [
    DataList,
    RowActions,
    PageHeader,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
    MatSlideToggleModule,
    TranslatePipe,
  ],
  templateUrl: './entity-page.html',
  styles: `
    .date-filter,
    .search-filter {
      width: 100%;
      max-width: 240px;
    }
    mat-paginator {
      background: transparent;
    }
  `,
})
export class EntityPage {
  private readonly api = inject(EntityApi);
  private readonly dialog = inject(MatDialog);
  private readonly confirmation = inject(Confirmation);
  private readonly notifier = inject(Notifier);
  private readonly actions = inject(ActionRunner);
  private readonly auth = inject(AuthService);

  protected readonly config = inject(ENTITY_CONFIG);
  protected readonly isHandset = inject(Viewport).isHandset;
  protected readonly canCreate = computed(() => this.allows(this.config.createBy));
  protected readonly canEdit = computed(() => this.allows(this.config.editBy));
  protected readonly canDelete = this.auth.isAdmin;
  protected readonly hasActions = computed(() => this.canEdit() || this.canDelete());
  protected readonly createLabel = computed(() =>
    this.canCreate() ? translate(`${this.config.texts}.create`) : '',
  );
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;

  protected readonly date = signal('');
  protected readonly searchText = signal('');
  protected readonly activeOnly = signal(false);
  private readonly search = toSignal(
    toObservable(this.searchText).pipe(
      debounceTime(SEARCH_DEBOUNCE_MS),
      map((text) => text.trim()),
      distinctUntilChanged(),
    ),
    { initialValue: '' },
  );
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  protected readonly loading = signal(false);
  private readonly version = signal(0);

  private readonly query = computed<ListQuery>(() => ({
    page: this.pageIndex(),
    size: this.pageSize(),
    date: this.date(),
    search: this.search(),
    activeOnly: this.activeOnly(),
    version: this.version(),
  }));
  protected readonly page = toSignal(
    toObservable(this.query).pipe(switchMap((query) => this.load(query))),
    { initialValue: EMPTY_PAGE },
  );

  protected filterByDate(value: string): void {
    this.date.set(value);
    this.pageIndex.set(0);
  }

  protected searchFor(text: string): void {
    this.searchText.set(text);
    this.pageIndex.set(0);
  }

  protected showActiveOnly(activeOnly: boolean): void {
    this.activeOnly.set(activeOnly);
    this.pageIndex.set(0);
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected isActive(entity: Entity): boolean | null {
    return this.config.isActive ? this.config.isActive(entity) : null;
  }

  protected async create(): Promise<void> {
    await this.openForm({ config: this.config });
  }

  protected async edit(entity: Entity): Promise<void> {
    if (this.canEdit()) {
      await this.openForm({ config: this.config, entity });
    }
  }

  protected async toggleActive(entity: Entity): Promise<void> {
    const activate = this.isActive(entity) === false;
    await this.run(
      this.api.setActive(this.config, entity.id, activate),
      translate(`${this.config.texts}.${activate ? 'activated' : 'deactivated'}`),
    );
  }

  protected async remove(entity: Entity): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: translate(`${this.config.texts}.deleteTitle`),
      message: translate(`${this.config.texts}.deleteMessage`),
      confirmLabel: translate('action.delete'),
      destructive: true,
    });
    if (confirmed) {
      await this.run(
        this.api.delete(this.config, entity.id),
        translate(`${this.config.texts}.deleted`),
      );
    }
  }

  private allows(permission: Permission): boolean {
    return permission === 'ADMIN' ? this.auth.isAdmin() : this.auth.canWrite();
  }

  private async openForm(data: EntityFormData): Promise<void> {
    const reference = this.dialog.open<EntityFormDialog, EntityFormData, Entity>(EntityFormDialog, {
      data,
      ...formDialogSize(this.isHandset()),
    });
    if (await firstValueFrom(reference.afterClosed())) {
      this.notifier.success(translate(`${this.config.texts}.${data.entity ? 'saved' : 'created'}`));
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

  private load(query: ListQuery): Observable<Page<Entity>> {
    this.loading.set(true);
    return this.fetch(query).pipe(
      catchError((error: unknown) => {
        this.actions.report(error);
        return of(EMPTY_PAGE);
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  private fetch(query: ListQuery): Observable<Page<Entity>> {
    if (query.date) {
      return this.api.byDate(this.config, query.date).pipe(map((all) => localPage(all, query)));
    }
    if (this.config.paged) {
      return this.api.page(
        this.config,
        { page: query.page, size: query.size },
        { search: query.search, activeOnly: query.activeOnly },
      );
    }
    return this.api.all(this.config).pipe(map((all) => localPage(all, query)));
  }
}

function localPage(all: readonly Entity[], query: ListQuery): Page<Entity> {
  return {
    content: slicePage(all, query.page, query.size),
    metadata: {
      currentPage: query.page,
      totalPages: Math.ceil(all.length / query.size),
      pageSize: query.size,
      totalElements: all.length,
    },
  };
}
