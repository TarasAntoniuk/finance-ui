import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import {
  EMPTY,
  Observable,
  catchError,
  filter,
  firstValueFrom,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { Item, Warehouse } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { errorMessage } from '../../../core/errors/error-message';
import { Notifier } from '../../../core/errors/notifier';
import { TranslatePipe, translate } from '../../../core/i18n/translate';
import { Viewport } from '../../../core/layout/viewport';
import { optionalText, requiredValue } from '../../../shared/forms/form-values';
import { formatDate } from '../../../shared/format/date-time';
import { formatQuantity } from '../../../shared/format/item-codes';
import { formatMoney } from '../../../shared/format/money';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { formDialogSize } from '../../../shared/ui/dialog-size';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { quantitiesByItem } from '../picker/item-picker';
import { ItemPickerData, ItemPickerDialog, ItemPickerResult } from '../picker/item-picker-dialog';
import { todayIso } from '../../reports/period';
import { StockApi } from '../stock.api';
import {
  MAX_TRANSFER_LINES,
  TransferLineForm,
  addTransferPicks,
  toTransferLineRequest,
  transferLineForm,
} from './transfer-lines';
import {
  StockTransfer,
  StockTransferRequest,
  TRANSFERS_ROUTE,
  TransfersApi,
} from './transfers.api';

const SECONDS_SUFFIX = ':00';
const DATE_TIME_INPUT_LENGTH = 16;
const MAX_NOTE = 500;
const PICKER_WIDTH = '960px';

/** A lot a line may name: what is left of it in the source warehouse. */
interface LotChoice {
  readonly id: number;
  readonly itemId: number;
  readonly label: string;
  readonly receivedAt?: string;
  readonly quantity: number | null;
}

/**
 * Full-page editor of a transfer between warehouses: `new` creates a draft, an id edits one. A line
 * names a lot or leaves it to the oldest lots; posting moves the goods at the cost they carry.
 */
@Component({
  selector: 'app-transfer-editor',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    StatusBadge,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    TranslatePipe,
  ],
  templateUrl: './transfer-editor.html',
  styleUrl: './transfer-editor.scss',
})
export class TransferEditor {
  private readonly api = inject(TransfersApi);
  private readonly stockApi = inject(StockApi);
  private readonly referenceData = inject(ReferenceDataApi);
  private readonly notifier = inject(Notifier);
  private readonly actions = inject(ActionRunner);
  private readonly confirmation = inject(Confirmation);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly isHandset = inject(Viewport).isHandset;

  /** Route parameter; absent on `/inventory/transfers/new`. */
  readonly id = input<string>();

  protected readonly backRoute = TRANSFERS_ROUTE;
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly canWrite = this.auth.canWrite;
  protected readonly maxLines = MAX_TRANSFER_LINES;
  protected readonly maxNote = MAX_NOTE;

  protected readonly transfer = signal<StockTransfer | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);

  protected readonly form = inject(FormBuilder).group({
    organizationId: [
      this.auth.currentUser()?.organizationId ?? (null as number | null),
      this.auth.isAdmin() ? Validators.required : [],
    ],
    sourceWarehouseId: [null as number | null, Validators.required],
    targetWarehouseId: [null as number | null, Validators.required],
    transferDate: ['', Validators.required],
    postingDateTime: [''],
    note: ['', Validators.maxLength(MAX_NOTE)],
    lines: new FormArray<TransferLineForm>(
      [transferLineForm()],
      [Validators.required, Validators.maxLength(MAX_TRANSFER_LINES)],
    ),
  });
  protected readonly lines = this.form.controls.lines;

  private readonly formValue = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly organizations = toSignal(
    toObservable(this.isAdmin).pipe(
      filter(Boolean),
      switchMap(() => this.referenceData.organizations()),
    ),
    { initialValue: [] },
  );
  private readonly activeItems = toSignal(this.referenceData.items(), { initialValue: [] });
  /** Only goods move; items a saved line uses stay listed even when deactivated. */
  protected readonly items = computed<readonly Item[]>(() => {
    const goods = this.activeItems().filter((item) => item.type === 'GOODS');
    const known = new Set(goods.map((item) => item.id));
    const used = (this.transfer()?.lines ?? [])
      .filter((line) => line.itemId !== undefined && !known.has(line.itemId))
      .map((line) => ({
        id: line.itemId as number,
        code: line.itemCode,
        name: line.itemName,
        unitCode: line.unitCode,
        type: 'GOODS' as const,
      }));
    return [...goods, ...used];
  });

  private readonly activeWarehouses = toSignal(this.referenceData.warehouses(), {
    initialValue: [],
  });
  /** Active warehouses of the organization, plus the ones a saved transfer uses. */
  protected readonly warehouses = computed<readonly Warehouse[]>(() => {
    const organizationId = this.formValue().organizationId;
    const ofOrganization = this.activeWarehouses().filter(
      (warehouse) =>
        !this.isAdmin() || organizationId === null || warehouse.organizationId === organizationId,
    );
    const saved = this.transfer();
    const used: Warehouse[] = saved
      ? [
          {
            id: saved.sourceWarehouseId as number,
            code: saved.sourceWarehouseCode,
            name: saved.sourceWarehouseName,
          },
          {
            id: saved.targetWarehouseId as number,
            code: saved.targetWarehouseCode,
            name: saved.targetWarehouseName,
          },
        ]
      : [];
    const listed = new Set(ofOrganization.map((warehouse) => warehouse.id));
    return [...ofOrganization, ...used.filter((warehouse) => !listed.has(warehouse.id))];
  });

  /** Lots now in the source warehouse; a lot a saved line names stays even when nothing is left. */
  private readonly sourceLots = toSignal(
    toObservable(
      computed(() => ({
        organizationId: this.formValue().organizationId,
        warehouseId: this.formValue().sourceWarehouseId,
      })),
    ).pipe(
      switchMap(({ organizationId, warehouseId }) => this.loadLots(organizationId, warehouseId)),
    ),
    { initialValue: [] as readonly LotChoice[] },
  );

  protected readonly isNew = computed(() => !this.id());
  protected readonly readOnly = computed(() => {
    const status = this.transfer()?.status;
    return status !== undefined && status !== 'DRAFT';
  });
  protected readonly title = computed(() => {
    const saved = this.transfer();
    return saved
      ? translate('transfers.numbered', { id: saved.id })
      : translate('transfers.create');
  });
  protected readonly totalCost = computed(() => {
    const cost = this.transfer()?.totalCost;
    return typeof cost === 'number' ? formatMoney(cost) : null;
  });
  protected readonly sameWarehouse = computed(() => {
    const value = this.formValue();
    return value.sourceWarehouseId !== null && value.sourceWarehouseId === value.targetWarehouseId;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    toObservable(this.id)
      .pipe(
        filter((id): id is string => Boolean(id)),
        switchMap((id) => this.load(Number(id))),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((transfer) => this.show(transfer));
    this.form.controls.organizationId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => {
        this.form.controls.sourceWarehouseId.reset();
        this.form.controls.targetWarehouseId.reset();
      });
    this.form.controls.sourceWarehouseId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.lines.controls.forEach((line) => line.controls.lotId.setValue(null)));
  }

  protected lotsFor(index: number): readonly LotChoice[] {
    const line = this.formValue().lines[index];
    if (!line || line.itemId === null) {
      return [];
    }
    const lots = this.sourceLots().filter((lot) => lot.itemId === line.itemId);
    const saved = this.transfer()?.lines?.[index];
    const keepsSaved =
      saved?.lotId !== undefined &&
      saved.itemId === line.itemId &&
      !lots.some((lot) => lot.id === saved.lotId);
    return keepsSaved
      ? [
          ...lots,
          {
            id: saved.lotId as number,
            itemId: line.itemId,
            label: saved.lotLabel ?? '',
            quantity: null,
          },
        ]
      : lots;
  }

  protected lotLabel(lot: LotChoice): string {
    const left =
      lot.quantity === null
        ? ''
        : ` · ${translate('transfers.lotLeft', { quantity: formatQuantity(lot.quantity) })}`;
    const date = lot.receivedAt ? ` · ${formatDate(lot.receivedAt)}` : '';
    return `${lot.label}${date}${left}`;
  }

  protected unitOf(index: number): string {
    const itemId = this.formValue().lines[index]?.itemId;
    return this.items().find((item) => item.id === itemId)?.unitCode ?? '';
  }

  protected lineCost(index: number): string | null {
    const cost = this.transfer()?.lines?.[index]?.cost;
    return this.readOnly() && typeof cost === 'number' ? formatMoney(cost) : null;
  }

  protected chooseItem(line: TransferLineForm): void {
    line.controls.lotId.setValue(null);
  }

  protected warehouseLabel(warehouse: Warehouse): string {
    return [warehouse.code, warehouse.name].filter(Boolean).join(' · ');
  }

  protected addLine(): void {
    if (this.lines.length < MAX_TRANSFER_LINES) {
      this.lines.push(transferLineForm());
      this.lines.markAsDirty();
    }
  }

  protected removeLine(index: number): void {
    if (this.lines.length > 1) {
      this.lines.removeAt(index);
      this.lines.markAsDirty();
    }
  }

  /** Opens the picker on the source warehouse, with its lots to pick from. */
  protected async pickItems(): Promise<void> {
    const value = this.form.getRawValue();
    const reference = this.dialog.open<ItemPickerDialog, ItemPickerData, ItemPickerResult>(
      ItemPickerDialog,
      {
        data: {
          items: this.items(),
          inDocument: quantitiesByItem(value.lines),
          stockOf:
            value.sourceWarehouseId !== null
              ? { organizationId: value.organizationId, warehouseId: value.sourceWarehouseId }
              : null,
          lots: 'pick',
          withPrice: false,
        },
        ...this.pickerSize(),
      },
    );
    const picks = await firstValueFrom(reference.afterClosed());
    if (!picks?.length) {
      return;
    }
    const skipped = addTransferPicks(this.lines, picks, MAX_TRANSFER_LINES);
    if (skipped > 0) {
      this.notifier.error(translate('picker.tooMany', { count: skipped, max: MAX_TRANSFER_LINES }));
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.readOnly() || this.sameWarehouse()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      const existing = this.transfer();
      if (existing) {
        this.show(await firstValueFrom(this.api.update(existing.id, this.toRequest())));
        this.notifier.success(translate('transfers.saved'));
        return;
      }
      const created = await firstValueFrom(this.api.create(this.toRequest()));
      this.notifier.success(translate('transfers.created'));
      await this.router.navigate([TRANSFERS_ROUTE, created.id], { replaceUrl: true });
    } catch (error) {
      this.reportError(error);
    } finally {
      this.saving.set(false);
    }
  }

  /** Saves pending changes first, so what is posted is what the user sees. */
  protected async post(): Promise<void> {
    const existing = this.transfer();
    if (!existing) {
      return;
    }
    if (this.form.dirty) {
      await this.save();
      if (this.form.dirty) {
        return;
      }
    }
    await this.change(this.api.post(existing.id), translate('transfers.posted'));
  }

  protected async unpost(): Promise<void> {
    const existing = this.transfer();
    if (!existing) {
      return;
    }
    const confirmed = await this.confirmation.ask({
      title: translate('transfers.unpostTitle'),
      message: translate('transfers.unpostMessage'),
      confirmLabel: translate('action.unpost'),
    });
    if (confirmed) {
      await this.change(this.api.unpost(existing.id), translate('transfers.returnedToDraft'));
    }
  }

  private async change(action: Observable<StockTransfer>, successMessage: string): Promise<void> {
    this.saving.set(true);
    try {
      this.show(await firstValueFrom(action));
      this.notifier.success(successMessage);
    } catch (error) {
      this.reportError(error);
    } finally {
      this.saving.set(false);
    }
  }

  private reportError(error: unknown): void {
    const message = errorMessage(error);
    if (message) {
      this.notifier.error(message);
    }
  }

  private pickerSize() {
    const size = formDialogSize(this.isHandset());
    return this.isHandset()
      ? size
      : { ...size, width: PICKER_WIDTH, autoFocus: 'first-tabbable' as const };
  }

  private loadLots(
    organizationId: number | null,
    warehouseId: number | null,
  ): Observable<readonly LotChoice[]> {
    if (warehouseId === null || (this.isAdmin() && organizationId === null)) {
      return of([]);
    }
    return this.stockApi
      .balances(todayIso(), {
        organizationId,
        warehouseId,
        itemId: null,
        lotId: null,
        supplierId: null,
        groupBy: ['WAREHOUSE', 'ITEM', 'LOT'],
      })
      .pipe(
        map((report) =>
          (report.lines ?? [])
            .filter((line) => line.item?.id !== undefined && line.lot?.id !== undefined)
            .map((line) => ({
              id: line.lot?.id as number,
              itemId: line.item?.id as number,
              label: line.lot?.label ?? '',
              receivedAt: line.lot?.receivedAt,
              quantity: line.quantity ?? 0,
            }))
            .sort((a, b) => (a.receivedAt ?? '').localeCompare(b.receivedAt ?? '')),
        ),
        catchError((error: unknown) => {
          this.actions.report(error);
          return of([]);
        }),
      );
  }

  private load(id: number): Observable<StockTransfer> {
    this.loading.set(true);
    return this.api.get(id).pipe(
      catchError((error: unknown) => {
        this.loading.set(false);
        this.actions.report(error);
        return EMPTY;
      }),
    );
  }

  private show(transfer: StockTransfer): void {
    this.loading.set(false);
    this.transfer.set(transfer);
    this.lines.clear({ emitEvent: false });
    (transfer.lines ?? []).forEach((line) =>
      this.lines.push(transferLineForm(line), { emitEvent: false }),
    );
    this.form.patchValue(
      {
        organizationId: transfer.organizationId ?? null,
        sourceWarehouseId: transfer.sourceWarehouseId ?? null,
        targetWarehouseId: transfer.targetWarehouseId ?? null,
        transferDate: transfer.transferDate ?? '',
        postingDateTime: transfer.postingDateTime?.slice(0, DATE_TIME_INPUT_LENGTH) ?? '',
        note: transfer.note ?? '',
      },
      { emitEvent: false },
    );
    this.form.updateValueAndValidity();
    this.form.markAsPristine();
    if (transfer.status === 'DRAFT' && this.canWrite()) {
      this.form.enable({ emitEvent: false });
    } else {
      this.form.disable({ emitEvent: false });
    }
  }

  private toRequest(): StockTransferRequest {
    const value = this.form.getRawValue();
    return {
      organizationId: this.isAdmin() ? (value.organizationId ?? undefined) : undefined,
      sourceWarehouseId: requiredValue(value.sourceWarehouseId),
      targetWarehouseId: requiredValue(value.targetWarehouseId),
      transferDate: requiredValue(value.transferDate),
      postingDateTime: value.postingDateTime
        ? `${value.postingDateTime}${SECONDS_SUFFIX}`
        : undefined,
      note: optionalText(value.note),
      lines: value.lines.map(toTransferLineRequest),
    };
  }
}
