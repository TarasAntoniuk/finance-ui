import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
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
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Router, RouterLink } from '@angular/router';
import {
  EMPTY,
  Observable,
  catchError,
  filter,
  firstValueFrom,
  map,
  startWith,
  switchMap,
} from 'rxjs';
import { Currency, Item, Warehouse } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { errorMessage } from '../../core/errors/error-message';
import { Notifier } from '../../core/errors/notifier';
import { TranslatePipe, translate } from '../../core/i18n/translate';
import { Viewport } from '../../core/layout/viewport';
import { optionalText, requiredValue } from '../../shared/forms/form-values';
import { formatQuantity } from '../../shared/format/item-codes';
import { formatMoney } from '../../shared/format/money';
import { Confirmation } from '../../shared/ui/confirm-dialog/confirmation';
import { formDialogSize } from '../../shared/ui/dialog-size';
import { StatusBadge } from '../../shared/ui/status-badge/status-badge';
import { quantitiesByItem } from '../inventory/picker/item-picker';
import {
  ItemPickerData,
  ItemPickerDialog,
  ItemPickerResult,
} from '../inventory/picker/item-picker-dialog';
import { addPicks } from '../invoices/invoice-picks';
import { applyItemDefaults } from '../invoices/invoice-line-form';
import { PURCHASE_INVOICES } from '../invoices/invoice-kinds';
import { InvoiceTotals, invoiceTotals, lineNet } from '../invoices/invoice-totals';
import { contractChoices, contractRef } from '../reference-data/contract-choices';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import {
  MAX_ORDER_LINES,
  OrderLineForm,
  fillSchedule,
  hasOwnSchedule,
  orderLineForm,
  toOrderLineRequest,
} from './purchase-order-lines';
import {
  PURCHASE_ORDERS_ROUTE,
  PurchaseOrder,
  PurchaseOrderRequest,
  PurchaseOrdersApi,
} from './purchase-orders.api';

const MAX_NOTE = 500;
const PICKER_WIDTH = '960px';

/**
 * Full-page editor of an order to a supplier: `new` creates a draft, an id edits one. The order's
 * delivery date and warehouse apply to every line, unless the user splits them per line. Confirming
 * fixes prices and dates; posted purchase invoices then receive the lines.
 */
@Component({
  selector: 'app-purchase-order-editor',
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
    MatSlideToggleModule,
    TranslatePipe,
  ],
  templateUrl: './purchase-order-editor.html',
  styleUrl: './purchase-order-editor.scss',
})
export class PurchaseOrderEditor {
  private readonly api = inject(PurchaseOrdersApi);
  private readonly referenceData = inject(ReferenceDataApi);
  private readonly notifier = inject(Notifier);
  private readonly actions = inject(ActionRunner);
  private readonly confirmation = inject(Confirmation);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly isHandset = inject(Viewport).isHandset;

  /** Route parameter; absent on `/purchase-orders/new`. */
  readonly id = input<string>();

  protected readonly backRoute = PURCHASE_ORDERS_ROUTE;
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly canWrite = this.auth.canWrite;
  protected readonly maxLines = MAX_ORDER_LINES;
  protected readonly maxNote = MAX_NOTE;

  protected readonly order = signal<PurchaseOrder | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  /** Each line names its own delivery date and warehouse. */
  protected readonly perLine = signal(false);
  private readonly edited = signal(false);

  protected readonly form = inject(FormBuilder).group({
    organizationId: [
      this.auth.currentUser()?.organizationId ?? (null as number | null),
      this.auth.isAdmin() ? Validators.required : [],
    ],
    supplierId: [null as number | null, Validators.required],
    contractId: [null as number | null, Validators.required],
    currencyId: [null as number | null, Validators.required],
    orderDate: ['', Validators.required],
    deliveryDate: ['', Validators.required],
    warehouseId: [null as number | null],
    note: ['', Validators.maxLength(MAX_NOTE)],
    lines: new FormArray<OrderLineForm>(
      [orderLineForm()],
      [Validators.required, Validators.maxLength(MAX_ORDER_LINES)],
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

  private readonly allCounterparties = toSignal(this.referenceData.counterparties(), {
    initialValue: [],
  });
  protected readonly suppliers = computed(() =>
    this.allCounterparties().filter((counterparty) => counterparty.type !== 'CUSTOMER'),
  );
  protected readonly currencies = toSignal(this.referenceData.currencies(), { initialValue: [] });
  protected readonly organizations = toSignal(
    toObservable(this.isAdmin).pipe(
      filter(Boolean),
      switchMap(() => this.referenceData.organizations()),
    ),
    { initialValue: [] },
  );
  private readonly activeItems = toSignal(this.referenceData.items(), { initialValue: [] });
  /** Active items plus the ones the order already uses, so a deactivated item still shows. */
  protected readonly items = computed<readonly Item[]>(() => {
    const active = this.activeItems();
    const known = new Set(active.map((item) => item.id));
    const used = (this.order()?.lines ?? [])
      .filter((line) => line.itemId !== undefined && !known.has(line.itemId))
      .map((line) => ({
        id: line.itemId as number,
        code: line.itemCode,
        name: line.itemName,
        unitCode: line.unitCode,
        vatCategory: line.vatCategory,
        vatRate: line.vatRate,
        type: line.goods ? ('GOODS' as const) : ('SERVICE' as const),
      }));
    return [...active, ...used];
  });
  private readonly activeWarehouses = toSignal(this.referenceData.warehouses(), {
    initialValue: [],
  });
  /** Active warehouses of the organization, plus the ones the saved order uses. */
  protected readonly warehouses = computed<readonly Warehouse[]>(() => {
    const organizationId = this.formValue().organizationId;
    const ofOrganization = this.activeWarehouses().filter(
      (warehouse) =>
        !this.isAdmin() || organizationId === null || warehouse.organizationId === organizationId,
    );
    const listed = new Set(ofOrganization.map((warehouse) => warehouse.id));
    const used = new Map<number, Warehouse>();
    const saved = this.order();
    if (saved?.warehouseId !== undefined && !listed.has(saved.warehouseId)) {
      used.set(saved.warehouseId, {
        id: saved.warehouseId,
        code: saved.warehouseCode,
        name: saved.warehouseName,
      });
    }
    for (const line of saved?.lines ?? []) {
      const id = line.expectedWarehouseId;
      if (id !== undefined && !listed.has(id)) {
        used.set(id, { id, code: line.expectedWarehouseCode, name: line.expectedWarehouseName });
      }
    }
    return [...ofOrganization, ...used.values()];
  });
  protected readonly currencyCode = computed(
    () =>
      this.currencies().find((currency) => currency.id === this.formValue().currencyId)?.code ??
      this.order()?.currencyCode ??
      '',
  );
  protected readonly contracts = contractChoices(
    'SUPPLIER',
    this.form.controls.contractId,
    computed(() => this.formValue().supplierId),
    computed(() => ({
      organizationId: this.isAdmin() ? this.formValue().organizationId : null,
      currencyCode: this.currencyCode(),
    })),
    computed(() => {
      const order = this.order();
      return contractRef(order?.contractId, order?.contractNumber, order?.supplierId);
    }),
  );
  protected readonly lacksContract = computed(
    () => this.formValue().supplierId !== null && this.contracts().length === 0,
  );

  protected readonly isNew = computed(() => !this.id());
  protected readonly status = computed(() => this.order()?.status ?? 'DRAFT');
  protected readonly readOnly = computed(() => this.status() !== 'DRAFT');
  protected readonly showsReceipts = computed(() => this.order() !== null && this.readOnly());
  protected readonly canReceive = computed(() => this.canWrite() && this.status() === 'CONFIRMED');
  protected readonly title = computed(() => {
    const order = this.order();
    return order
      ? translate('purchaseOrders.numbered', { id: order.id })
      : translate('purchaseOrders.create');
  });
  protected readonly totals = computed<InvoiceTotals>(() => {
    const order = this.order();
    return order && !this.edited()
      ? {
          totalNet: order.totalNet ?? 0,
          totalVat: order.totalVat ?? 0,
          totalGross: order.totalGross ?? 0,
          vatBreakdown: [],
        }
      : invoiceTotals(this.formValue().lines);
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    toObservable(this.id)
      .pipe(
        filter((id): id is string => Boolean(id)),
        switchMap((id) => this.load(Number(id))),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((order) => this.show(order));
    this.form.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.edited.set(this.edited() || this.form.dirty));
    this.form.controls.supplierId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.form.controls.contractId.reset());
    this.form.controls.organizationId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => {
        this.form.controls.warehouseId.reset();
        this.lines.controls.forEach((line) => line.controls.warehouseId.reset());
      });
    effect(() => this.matchCurrency(this.order(), this.currencies()));
  }

  /** Splits date and warehouse per line, starting from the order's; joining drops the lines' own. */
  protected splitSchedule(split: boolean): void {
    this.perLine.set(split);
    if (split) {
      const value = this.form.getRawValue();
      fillSchedule(this.lines.controls, value.deliveryDate ?? '', value.warehouseId);
    }
    this.lines.markAsDirty();
  }

  protected chooseItem(line: OrderLineForm, itemId: number): void {
    applyItemDefaults(
      line,
      this.items().find((item) => item.id === itemId),
    );
  }

  protected lineNet(index: number): string {
    const line = this.formValue().lines[index];
    return formatMoney(line ? lineNet(line.quantity, line.unitPriceNet) : null);
  }

  protected unitOf(index: number): string {
    const line = this.formValue().lines[index];
    return line?.unitCode || this.items().find((item) => item.id === line?.itemId)?.unitCode || '';
  }

  /** "received 2 of 5" on a confirmed order's line; empty while it is a draft. */
  protected receivedOf(index: number): string {
    const line = this.order()?.lines?.[index];
    if (!this.showsReceipts() || !line || !line.goods) {
      return '';
    }
    return translate('purchaseOrders.receivedOf', {
      received: formatQuantity(line.receivedQuantity ?? 0),
      ordered: formatQuantity(line.quantity ?? 0),
    });
  }

  protected money(amount: number | undefined): string {
    return formatMoney(amount, this.currencyCode());
  }

  protected warehouseLabel(warehouse: Warehouse): string {
    return [warehouse.code, warehouse.name].filter(Boolean).join(' · ');
  }

  protected addLine(): void {
    if (this.lines.length < MAX_ORDER_LINES) {
      const line = orderLineForm();
      if (this.perLine()) {
        const value = this.form.getRawValue();
        fillSchedule([line], value.deliveryDate ?? '', value.warehouseId);
      }
      this.lines.push(line);
      this.lines.markAsDirty();
    }
  }

  protected removeLine(index: number): void {
    if (this.lines.length > 1) {
      this.lines.removeAt(index);
      this.lines.markAsDirty();
    }
  }

  /** Opens the picker on the order's warehouse: free stock, lots and what is already on the way. */
  protected async pickItems(): Promise<void> {
    const value = this.form.getRawValue();
    const reference = this.dialog.open<ItemPickerDialog, ItemPickerData, ItemPickerResult>(
      ItemPickerDialog,
      {
        data: {
          items: this.activeItems(),
          inDocument: quantitiesByItem(value.lines),
          stockOf:
            value.warehouseId !== null
              ? { organizationId: value.organizationId, warehouseId: value.warehouseId }
              : null,
          lots: 'show',
          withPrice: true,
        },
        ...this.pickerSize(),
      },
    );
    const picks = await firstValueFrom(reference.afterClosed());
    if (!picks?.length) {
      return;
    }
    const skipped = addPicks(this.lines, picks, this.items(), MAX_ORDER_LINES, () =>
      this.scheduledLine(),
    );
    if (skipped > 0) {
      this.notifier.error(translate('picker.tooMany', { count: skipped, max: MAX_ORDER_LINES }));
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.readOnly()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      const existing = this.order();
      if (existing) {
        this.show(await firstValueFrom(this.api.update(existing.id, this.toRequest())));
        this.notifier.success(translate('purchaseOrders.saved'));
        return;
      }
      const created = await firstValueFrom(this.api.create(this.toRequest()));
      this.notifier.success(translate('purchaseOrders.created'));
      await this.router.navigate([PURCHASE_ORDERS_ROUTE, created.id], { replaceUrl: true });
    } catch (error) {
      this.reportError(error);
    } finally {
      this.saving.set(false);
    }
  }

  /** Saves pending changes first, so what is confirmed is what the user sees. */
  protected async confirm(): Promise<void> {
    const existing = this.order();
    if (!existing) {
      return;
    }
    if (this.form.dirty) {
      await this.save();
      if (this.form.dirty) {
        return;
      }
    }
    await this.change(this.api.confirm(existing.id), translate('purchaseOrders.confirmed'));
  }

  protected async unconfirm(): Promise<void> {
    const existing = this.order();
    if (existing) {
      await this.change(
        this.api.unconfirm(existing.id),
        translate('purchaseOrders.returnedToDraft'),
      );
    }
  }

  protected async close(): Promise<void> {
    const existing = this.order();
    if (!existing) {
      return;
    }
    const confirmed = await this.confirmation.ask({
      title: translate('purchaseOrders.closeTitle'),
      message: translate('purchaseOrders.closeMessage'),
      confirmLabel: translate('purchaseOrders.close'),
    });
    if (confirmed) {
      await this.change(this.api.close(existing.id), translate('purchaseOrders.closed'));
    }
  }

  protected async reopen(): Promise<void> {
    const existing = this.order();
    if (existing) {
      await this.change(this.api.reopen(existing.id), translate('purchaseOrders.reopened'));
    }
  }

  /** Opens a new purchase invoice filled with what is left to receive. */
  protected receive(): void {
    const existing = this.order();
    if (existing) {
      void this.router.navigate([PURCHASE_INVOICES.route, 'new'], {
        queryParams: { fromOrder: existing.id },
      });
    }
  }

  private scheduledLine(): OrderLineForm {
    const line = orderLineForm();
    if (this.perLine()) {
      const value = this.form.getRawValue();
      fillSchedule([line], value.deliveryDate ?? '', value.warehouseId);
    }
    return line;
  }

  private async change(action: Observable<PurchaseOrder>, successMessage: string): Promise<void> {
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

  private load(id: number): Observable<PurchaseOrder> {
    this.loading.set(true);
    return this.api.get(id).pipe(
      catchError((error: unknown) => {
        this.loading.set(false);
        this.actions.report(error);
        return EMPTY;
      }),
    );
  }

  private show(order: PurchaseOrder): void {
    this.loading.set(false);
    this.order.set(order);
    this.perLine.set(hasOwnSchedule(order));
    this.lines.clear({ emitEvent: false });
    (order.lines ?? []).forEach((line) =>
      this.lines.push(orderLineForm(line), { emitEvent: false }),
    );
    this.form.patchValue(
      {
        organizationId: order.organizationId ?? null,
        supplierId: order.supplierId ?? null,
        orderDate: order.orderDate ?? '',
        deliveryDate: order.deliveryDate ?? '',
        warehouseId: order.warehouseId ?? null,
        note: order.note ?? '',
      },
      { emitEvent: false },
    );
    this.form.patchValue({
      contractId: order.contractId ?? null,
      currencyId: order.currencyId ?? null,
    });
    this.form.markAsPristine();
    this.edited.set(false);
    if (order.status === 'DRAFT' && this.canWrite()) {
      this.form.enable({ emitEvent: false });
    } else {
      this.form.disable({ emitEvent: false });
    }
  }

  /** The response names the currency by code too; an older order may lack its id. */
  private matchCurrency(order: PurchaseOrder | null, currencies: readonly Currency[]): void {
    const currencyId = currencies.find((currency) => currency.code === order?.currencyCode)?.id;
    if (currencyId !== undefined && this.form.controls.currencyId.value === null) {
      this.form.controls.currencyId.setValue(currencyId);
    }
  }

  private toRequest(): PurchaseOrderRequest {
    const value = this.form.getRawValue();
    const perLine = this.perLine();
    return {
      organizationId: this.isAdmin() ? (value.organizationId ?? undefined) : undefined,
      supplierId: requiredValue(value.supplierId),
      contractId: requiredValue(value.contractId),
      currencyId: requiredValue(value.currencyId),
      orderDate: requiredValue(value.orderDate),
      deliveryDate: requiredValue(value.deliveryDate),
      warehouseId: value.warehouseId ?? undefined,
      note: optionalText(value.note),
      lines: value.lines.map((line) => toOrderLineRequest(line, perLine)),
    };
  }
}
