import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Observable, catchError, finalize, firstValueFrom, of, switchMap } from 'rxjs';
import {
  AccountStatus,
  BankAccount,
  DEFAULT_PAGE_SIZE,
  HolderType,
} from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Notifier } from '../../../core/errors/notifier';
import { Viewport } from '../../../core/layout/viewport';
import { Column } from '../../../shared/ui/data-list/column';
import { DataList } from '../../../shared/ui/data-list/data-list';
import { slicePage } from '../../../shared/ui/data-list/local-page';
import { RowActions } from '../../../shared/ui/data-list/row-actions';
import { formDialogSize } from '../../../shared/ui/dialog-size';
import { PageHeader } from '../../../shared/ui/page-header/page-header';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { BankAccountFormData, BankAccountFormDialog } from './bank-account-form-dialog';
import { BankAccountsApi } from './bank-accounts.api';
import { TranslatePipe, translate } from '../../../core/i18n/translate';

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const ALL_HOLDERS = 'ALL';
const DEFAULT_MARK = '★';

type HolderFilter = HolderType | typeof ALL_HOLDERS;
type HolderNames = ReadonlyMap<string, string>;

export const HOLDER_FILTERS: readonly { label: string; value: HolderFilter }[] = [
  { label: translate('status.ALL'), value: ALL_HOLDERS },
  { label: translate('banking.accounts.organizations'), value: 'ORGANIZATION' },
  { label: translate('banking.accounts.counterparties'), value: 'COUNTERPARTY' },
];

export const STATUS_ACTIONS: readonly { status: AccountStatus; label: string; icon: string }[] = [
  { status: 'ACTIVE', label: translate('action.activate'), icon: 'check_circle' },
  { status: 'INACTIVE', label: translate('action.deactivate'), icon: 'pause_circle' },
  { status: 'CLOSED', label: translate('banking.accounts.close'), icon: 'block' },
];

export function holderKey(type: HolderType, id: number): string {
  return `${type}:${id}`;
}

export function accountColumns(holderNames: () => HolderNames): readonly Column<BankAccount>[] {
  return [
    {
      key: 'number',
      header: translate('banking.accounts.accountNumber'),
      value: (account) =>
        account.isDefault ? `${account.accountNumber} ${DEFAULT_MARK}` : account.accountNumber,
      role: 'title',
      nowrap: true,
    },
    {
      key: 'name',
      header: translate('field.name'),
      value: (account) => account.accountName ?? '—',
    },
    {
      key: 'holder',
      header: translate('banking.accounts.holder'),
      value: (account) => holderNames().get(holderKey(account.holderType, account.holderId)) ?? '—',
      role: 'subtitle',
    },
    { key: 'bank', header: translate('field.bank'), value: (account) => account.bank?.name ?? '—' },
    {
      key: 'currency',
      header: translate('field.currency'),
      value: (account) => account.currency?.code ?? '—',
      role: 'trailing',
    },
    {
      key: 'status',
      header: translate('field.status'),
      value: (account) => account.status ?? 'ACTIVE',
      role: 'status',
    },
  ];
}

@Component({
  selector: 'app-bank-accounts-page',
  imports: [
    DataList,
    RowActions,
    PageHeader,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
    TranslatePipe,
  ],
  templateUrl: './bank-accounts-page.html',
  styles: `
    .filters {
      display: block;
      margin-bottom: 12px;
    }
    mat-paginator {
      background: transparent;
    }
  `,
})
export class BankAccountsPage {
  private readonly api = inject(BankAccountsApi);
  private readonly referenceData = inject(ReferenceDataApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);
  private readonly actions = inject(ActionRunner);

  protected readonly canWrite = inject(AuthService).canWrite;
  protected readonly isHandset = inject(Viewport).isHandset;
  protected readonly createLabel = computed(() =>
    this.canWrite() ? translate('banking.accounts.create') : '',
  );
  protected readonly holderFilters = HOLDER_FILTERS;
  protected readonly statusActions = STATUS_ACTIONS;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;

  protected readonly holderFilter = signal<HolderFilter>(ALL_HOLDERS);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  protected readonly loading = signal(false);
  private readonly version = signal(0);

  private readonly organizations = toSignal(this.referenceData.organizations(), {
    initialValue: [],
  });
  private readonly counterparties = toSignal(this.referenceData.counterparties(), {
    initialValue: [],
  });
  private readonly holderNames = computed<HolderNames>(
    () =>
      new Map([
        ...this.organizations().map(
          (organization) =>
            [holderKey('ORGANIZATION', organization.id), organization.name] as const,
        ),
        ...this.counterparties().map(
          (counterparty) =>
            [holderKey('COUNTERPARTY', counterparty.id), counterparty.name] as const,
        ),
      ]),
  );
  protected readonly columns = accountColumns(this.holderNames);

  private readonly accounts = toSignal(
    toObservable(this.version).pipe(switchMap(() => this.load())),
    { initialValue: [] as readonly BankAccount[] },
  );
  protected readonly filtered = computed(() => {
    const filter = this.holderFilter();
    return filter === ALL_HOLDERS
      ? this.accounts()
      : this.accounts().filter((account) => account.holderType === filter);
  });
  protected readonly visible = computed(() =>
    slicePage(this.filtered(), this.pageIndex(), this.pageSize()),
  );

  protected filterBy(filter: HolderFilter | undefined): void {
    this.holderFilter.set(filter ?? ALL_HOLDERS);
    this.pageIndex.set(0);
  }

  protected changePage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected async create(): Promise<void> {
    await this.openForm({});
  }

  protected async edit(account: BankAccount): Promise<void> {
    await this.openForm({ account });
  }

  protected async changeStatus(account: BankAccount, status: AccountStatus): Promise<void> {
    await this.run(
      this.api.changeStatus(account.id, status),
      translate('banking.accounts.statusChanged'),
    );
  }

  protected async toggleDefault(account: BankAccount): Promise<void> {
    const action = account.isDefault
      ? this.api.unsetDefault(account.id)
      : this.api.setDefault(account.id);
    await this.run(
      action,
      account.isDefault
        ? translate('banking.accounts.defaultRemoved')
        : translate('banking.accounts.defaultSet'),
    );
  }

  private async openForm(data: BankAccountFormData): Promise<void> {
    if (!this.canWrite()) {
      return;
    }
    const reference = this.dialog.open<BankAccountFormDialog, BankAccountFormData, BankAccount>(
      BankAccountFormDialog,
      { data, ...formDialogSize(this.isHandset()) },
    );
    if (await firstValueFrom(reference.afterClosed())) {
      this.notifier.success(
        data.account ? translate('banking.accounts.saved') : translate('banking.accounts.created'),
      );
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

  private load(): Observable<readonly BankAccount[]> {
    this.loading.set(true);
    return this.api.list().pipe(
      catchError((error: unknown) => {
        this.actions.report(error);
        return of([]);
      }),
      finalize(() => this.loading.set(false)),
    );
  }
}
