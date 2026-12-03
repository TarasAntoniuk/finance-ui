import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Observable, catchError, finalize, of, switchMap } from 'rxjs';
import { DEFAULT_PAGE_SIZE, Page } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { USER_ROLES, ROLE_LABELS, UserRole } from '../../../core/auth/current-user';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { RowActions } from '../../../shared/ui/data-list/row-actions';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { UserSummary, UsersApi } from './users.api';
import { TranslatePipe, translate } from '../../../core/i18n/translate';

const MAKE_ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  ADMIN: translate('admin.users.makeRole.ADMIN'),
  USER: translate('admin.users.makeRole.USER'),
  GUEST: translate('admin.users.makeRole.GUEST'),
};

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const EMPTY_PAGE: Page<UserSummary> = {
  content: [],
  metadata: { currentPage: 0, totalPages: 0, pageSize: DEFAULT_PAGE_SIZE, totalElements: 0 },
};

export function userColumns(selfId: string | undefined): readonly Column<UserSummary>[] {
  return [
    {
      key: 'email',
      header: translate('fields.email'),
      value: (user) =>
        String(user.id) === selfId
          ? translate('admin.users.you', { email: user.email })
          : user.email,
      role: 'title',
    },
    {
      key: 'role',
      header: translate('admin.users.role'),
      value: (user) => ROLE_LABELS[user.role],
      role: 'subtitle',
    },
    {
      key: 'status',
      header: translate('field.status'),
      value: (user) => (user.isActive === false ? 'INACTIVE' : 'ACTIVE'),
      role: 'status',
    },
  ];
}

interface ListQuery {
  readonly page: number;
  readonly size: number;
  readonly version: number;
}

/** Role and access management. The signed-in admin cannot change themselves; the backend refuses it. */
@Component({
  selector: 'app-users-page',
  imports: [
    DataList,
    RowActions,
    PageHeader,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
    TranslatePipe,
  ],
  templateUrl: './users-page.html',
  styles: `
    mat-paginator {
      background: transparent;
    }
  `,
})
export class UsersPage {
  private readonly api = inject(UsersApi);
  private readonly actions = inject(ActionRunner);
  private readonly confirmation = inject(Confirmation);
  private readonly selfId = inject(AuthService).currentUser()?.id;

  protected readonly isHandset = inject(Viewport).isHandset;
  protected readonly columns = userColumns(this.selfId);
  protected readonly roles = USER_ROLES;
  protected readonly makeRoleLabels = MAKE_ROLE_LABELS;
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

  protected isSelf(user: UserSummary): boolean {
    return String(user.id) === this.selfId;
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected async changeRole(user: UserSummary, role: UserRole): Promise<void> {
    const confirmed = await this.confirmation.ask({
      title: translate(`admin.users.confirmRole.${role}`, { email: user.email }),
      message:
        role === 'ADMIN'
          ? translate('admin.users.adminWarning')
          : translate('admin.users.roleAppliesLater'),
      confirmLabel: translate('admin.users.changeRole'),
    });
    if (confirmed) {
      await this.run(this.api.changeRole(user.id, role), translate('admin.users.roleChanged'));
    }
  }

  protected async toggleActive(user: UserSummary): Promise<void> {
    const activate = user.isActive === false;
    if (!activate) {
      const confirmed = await this.confirmation.ask({
        title: translate('admin.users.deactivateTitle', { email: user.email }),
        message: translate('admin.users.deactivateMessage'),
        confirmLabel: translate('action.deactivate'),
        destructive: true,
      });
      if (!confirmed) {
        return;
      }
    }
    await this.run(
      this.api.changeStatus(user.id, activate),
      translate(activate ? 'admin.users.activated' : 'admin.users.deactivated'),
    );
  }

  private async run(action: Observable<unknown>, successMessage: string): Promise<void> {
    if (await this.actions.run(action, successMessage)) {
      this.version.update((version) => version + 1);
    }
  }

  private load(query: ListQuery): Observable<Page<UserSummary>> {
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
