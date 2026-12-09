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
import { Viewport } from '../../core/layout/viewport';
import { ActionRunner } from '../../core/errors/action-runner';
import { errorMessage } from '../../core/errors/error-message';
import { Notifier } from '../../core/errors/notifier';
import { optionalText, requiredValue } from '../../shared/forms/form-values';
import { VAT_CATEGORY_LABELS, formatPercent } from '../../shared/format/item-codes';
import { formatMoney } from '../../shared/format/money';
import { formDialogSize } from '../../shared/ui/dialog-size';
import { StatusBadge } from '../../shared/ui/status-badge/status-badge';
import { contractChoices, contractRef } from '../reference-data/contract-choices';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import {
  InvoiceLineForm,
  MAX_LINE_DESCRIPTION,
  applyItemDefaults,
  invoiceLineForm,
  toLineRequest,
} from './invoice-line-form';
import { InvoiceTotals, invoiceTotals, lineNet } from './invoice-totals';
import {
  INVOICE_KIND,
  Invoice,
  InvoiceRequest,
  MAX_INVOICE_LINES,
  VatGroup,
  invoiceTitle,
} from './invoice';
import { InvoicesApi } from './invoices.api';
import { quantitiesByItem } from '../inventory/picker/item-picker';
import {
  ItemPickerData,
  ItemPickerDialog,
  ItemPickerResult,
} from '../inventory/picker/item-picker-dialog';
import { addPicks } from './invoice-picks';
import { remainingLines } from '../purchase-orders/purchase-order-lines';
import {
  PURCHASE_ORDERS_ROUTE,
  PurchaseOrder,
  PurchaseOrdersApi,
} from '../purchase-orders/purchase-orders.api';
import { TranslatePipe, translate } from '../../core/i18n/translate';

const SECONDS_SUFFIX = ':00';
const DATE_TIME_INPUT_LENGTH = 16;
const MAX_INVOICE_NUMBER = 50;
const MAX_BUYER_REFERENCE = 100;
const MAX_NOTE = 500;
const PICKER_WIDTH = '960px';

/**
 * Full-page editor for an invoice of the route's kind: `new` creates a draft, an id edits one.
 * Totals shown while typing are a preview; after saving the server's totals are shown.
 */
@Component({
  selector: 'app-invoice-editor',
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
  templateUrl: './invoice-editor.html',
  styleUrl: './invoice-editor.scss',
})
export class InvoiceEditor {
  private readonly api = inject(InvoicesApi);
  private readonly ordersApi = inject(PurchaseOrdersApi);
  private readonly referenceData = inject(ReferenceDataApi);
  private readonly notifier = inject(Notifier);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly isHandset = inject(Viewport).isHandset;

  /** Route parameter; absent on `<kind route>/new`. */
  readonly id = input<string>();
  /** Query parameter of a new purchase invoice: the confirmed order whose remaining lines it receives. */
  readonly fromOrder = input<string>();

  protected readonly kind = inject(INVOICE_KIND);
  protected readonly backRoute = this.kind.route;
  protected readonly ordersRoute = PURCHASE_ORDERS_ROUTE;
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly vatCategories = Object.entries(VAT_CATEGORY_LABELS).map(([code, label]) => ({
    code,
    label,
  }));
  protected readonly maxLines = MAX_INVOICE_LINES;
  protected readonly maxInvoiceNumber = MAX_INVOICE_NUMBER;
  protected readonly maxBuyerReference = MAX_BUYER_REFERENCE;
  protected readonly maxNote = MAX_NOTE;
  protected readonly maxLineDescription = MAX_LINE_DESCRIPTION;
  protected readonly formatPercent = formatPercent;

  protected readonly invoice = signal<Invoice | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  private readonly edited = signal(false);

  protected readonly form = inject(FormBuilder).group({
    organizationId: [
      this.auth.currentUser()?.organizationId ?? (null as number | null),
      this.auth.isAdmin() ? Validators.required : [],
    ],
    counterpartyId: [null as number | null, Validators.required],
    contractId: [null as number | null, Validators.required],
    warehouseId: [null as number | null],
    number: [
      '',
      this.kind.numberedOnPosting
        ? []
        : [Validators.required, Validators.maxLength(MAX_INVOICE_NUMBER)],
    ],
    issueDate: ['', Validators.required],
    dueDate: [''],
    postingDateTime: [''],
    currencyId: [null as number | null, Validators.required],
    buyerReference: ['', Validators.maxLength(MAX_BUYER_REFERENCE)],
    note: ['', Validators.maxLength(MAX_NOTE)],
    lines: new FormArray<InvoiceLineForm>(
      [invoiceLineForm()],
      [Validators.required, Validators.maxLength(MAX_INVOICE_LINES)],
    ),
  });
  protected readonly lines = this.form.controls.lines;

  private readonly allCounterparties = toSignal(this.referenceData.counterparties(), {
    initialValue: [],
  });
  protected readonly counterparties = computed(() =>
    this.allCounterparties().filter(
      (counterparty) => counterparty.type !== this.kind.excludedCounterpartyType,
    ),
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
  private readonly activeWarehouses = toSignal(this.referenceData.warehouses(), {
    initialValue: [],
  });

  /** Active items plus any item the invoice already uses, so a deactivated one still shows. */
  protected readonly items = computed<readonly Item[]>(() => {
    const active = this.activeItems();
    const known = new Set(active.map((item) => item.id));
    const used = (this.invoice()?.lines ?? [])
      .filter((line) => line.itemId !== undefined && !known.has(line.itemId))
      .map((line) => ({
        id: line.itemId as number,
        code: line.itemCode,
        name: line.itemName,
        unitCode: line.unitCode,
        vatCategory: line.vatCategory,
        vatRate: line.vatRate,
      }));
    return [...active, ...used];
  });

  /**
   * Active warehouses of the invoice's organization, plus the one the invoice already uses, so a
   * deactivated warehouse still shows. Administrators get every organization's warehouses.
   */
  protected readonly warehouses = computed<readonly Warehouse[]>(() => {
    const organizationId = this.formValue().organizationId;
    const ofOrganization = this.activeWarehouses().filter(
      (warehouse) =>
        !this.isAdmin() || organizationId === null || warehouse.organizationId === organizationId,
    );
    const invoice = this.invoice();
    const usedId = invoice?.warehouseId;
    const isListed = ofOrganization.some((warehouse) => warehouse.id === usedId);
    return usedId === undefined || isListed
      ? ofOrganization
      : [...ofOrganization, { id: usedId, name: invoice?.warehouseName }];
  });
  /** Goods lines move stock, so they need a warehouse; services do not. */
  protected readonly needsWarehouse = computed(() => {
    const goods = new Set(
      this.items()
        .filter((item) => item.type === 'GOODS')
        .map((item) => item.id),
    );
    return this.formValue().lines.some((line) => line.itemId !== null && goods.has(line.itemId));
  });

  private readonly formValue = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    { initialValue: this.form.getRawValue() },
  );
  protected readonly currencyCode = computed(
    () =>
      this.currencies().find((currency) => currency.id === this.formValue().currencyId)?.code ??
      this.invoice()?.currencyCode ??
      '',
  );
  protected readonly contracts = contractChoices(
    this.kind.contractType,
    this.form.controls.contractId,
    computed(() => this.formValue().counterpartyId),
    computed(() => ({
      organizationId: this.isAdmin() ? this.formValue().organizationId : null,
      currencyCode: this.currencyCode(),
    })),
    computed(() => {
      const invoice = this.invoice();
      return contractRef(invoice?.contractId, invoice?.contractNumber, invoice?.counterpartyId);
    }),
  );
  protected readonly lacksContract = computed(
    () => this.formValue().counterpartyId !== null && this.contracts().length === 0,
  );
  protected readonly isNew = computed(() => !this.id());
  protected readonly reservedDraft = computed(() => this.invoice()?.reserved === true);
  protected readonly readOnly = computed(() => {
    const status = this.invoice()?.status;
    return status !== undefined && status !== 'DRAFT';
  });
  protected readonly title = computed(() => {
    const invoice = this.invoice();
    return invoice
      ? invoiceTitle(invoice)
      : this.isNew()
        ? this.kind.createTitle
        : translate('invoices.untitled');
  });
  protected readonly showsServerTotals = computed(() => this.invoice() !== null && !this.edited());
  /** Sales only, once posted; in the accounting currency, which may differ from the invoice's. */
  protected readonly costOfGoods = computed(() => {
    const cost = this.invoice()?.costOfGoods;
    return this.showsServerTotals() && typeof cost === 'number' ? formatMoney(cost) : null;
  });
  protected readonly totals = computed<InvoiceTotals>(() => {
    const invoice = this.invoice();
    return invoice && !this.edited()
      ? serverTotals(invoice)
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
      .subscribe((invoice) => this.show(invoice));
    toObservable(this.fromOrder)
      .pipe(
        filter((orderId): orderId is string => Boolean(orderId) && !this.id()),
        switchMap((orderId) => this.loadOrder(Number(orderId))),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((order) => this.receiveFrom(order));
    this.form.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.edited.set(this.edited() || this.form.dirty));
    this.form.controls.counterpartyId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.form.controls.contractId.reset());
    this.form.controls.organizationId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.form.controls.warehouseId.reset());
    effect(() => this.requireWarehouse(this.needsWarehouse()));
    effect(() => this.matchCurrency(this.invoice(), this.currencies()));
  }

  protected lineNet(index: number): string {
    const line = this.formValue().lines[index];
    return formatMoney(line ? lineNet(line.quantity, line.unitPriceNet) : null);
  }

  /** The purchase order a line delivers, if any. */
  protected orderOf(index: number): number | null {
    return this.formValue().lines[index]?.purchaseOrderId ?? null;
  }

  protected chooseItem(line: InvoiceLineForm, itemId: number): void {
    applyItemDefaults(
      line,
      this.items().find((item) => item.id === itemId),
    );
  }

  protected addLine(): void {
    if (this.lines.length < MAX_INVOICE_LINES) {
      this.lines.push(invoiceLineForm());
      this.lines.markAsDirty();
    }
  }

  /** Opens the item picker; for sales with a warehouse it shows what is free there. */
  protected async pickItems(): Promise<void> {
    const value = this.form.getRawValue();
    const warehouseId = value.warehouseId;
    const reference = this.dialog.open<ItemPickerDialog, ItemPickerData, ItemPickerResult>(
      ItemPickerDialog,
      {
        data: {
          items: this.activeItems(),
          inDocument: quantitiesByItem(value.lines),
          stockOf:
            this.kind.reservesStock && warehouseId !== null
              ? { organizationId: value.organizationId, warehouseId }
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
    const skipped = addPicks(this.lines, picks, this.items(), MAX_INVOICE_LINES);
    if (skipped > 0) {
      this.notifier.error(translate('picker.tooMany', { count: skipped, max: MAX_INVOICE_LINES }));
    }
  }

  private pickerSize() {
    const size = formDialogSize(this.isHandset());
    return this.isHandset()
      ? size
      : { ...size, width: PICKER_WIDTH, autoFocus: 'first-tabbable' as const };
  }

  protected removeLine(index: number): void {
    if (this.lines.length > 1) {
      this.lines.removeAt(index);
      this.lines.markAsDirty();
    }
  }

  protected money(amount: number | undefined): string {
    return formatMoney(amount, this.currencyCode());
  }

  protected warehouseLabel(warehouse: Warehouse): string {
    return [warehouse.code, warehouse.name].filter(Boolean).join(' · ');
  }

  protected vatLabel(category: string, rate: number): string {
    return `${category} · ${formatPercent(rate)}`;
  }

  protected async save(): Promise<void> {
    this.requireWarehouse(this.needsWarehouse());
    if (this.form.invalid || this.readOnly()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      const existing = this.invoice();
      const request = this.toRequest();
      if (existing) {
        this.show(await firstValueFrom(this.api.update(this.kind, existing.id, request)));
        this.notifier.success(translate('invoices.saved'));
        return;
      }
      const created = await firstValueFrom(this.api.create(this.kind, request));
      this.notifier.success(translate('invoices.created'));
      await this.router.navigate([this.kind.route, created.id], { replaceUrl: true });
    } catch (error) {
      const message = errorMessage(error);
      if (message) {
        this.notifier.error(message);
      }
    } finally {
      this.saving.set(false);
    }
  }

  private load(id: number) {
    this.loading.set(true);
    return this.api.get(this.kind, id).pipe(
      catchError((error: unknown) => {
        this.loading.set(false);
        this.actions.report(error);
        return EMPTY;
      }),
    );
  }

  private loadOrder(id: number): Observable<PurchaseOrder> {
    return this.ordersApi.get(id).pipe(
      catchError((error: unknown) => {
        this.actions.report(error);
        return EMPTY;
      }),
    );
  }

  /** Fills a new purchase invoice with what the order still expects, at the ordered prices. */
  private receiveFrom(order: PurchaseOrder): void {
    this.form.patchValue({
      organizationId: order.organizationId ?? null,
      counterpartyId: order.supplierId ?? null,
    });
    this.form.patchValue({
      contractId: order.contractId ?? null,
      currencyId: order.currencyId ?? null,
      warehouseId: order.warehouseId ?? null,
    });
    this.lines.clear();
    for (const line of remainingLines(order)) {
      this.lines.push(
        invoiceLineForm({
          ...line,
          quantity: line.remainingQuantity,
          purchaseOrderLineId: line.id,
          purchaseOrderId: order.id,
        }),
      );
    }
    this.lines.markAsDirty();
  }

  private show(invoice: Invoice): void {
    this.loading.set(false);
    this.invoice.set(invoice);
    this.lines.clear({ emitEvent: false });
    (invoice.lines ?? []).forEach((line) =>
      this.lines.push(invoiceLineForm(line), { emitEvent: false }),
    );
    this.form.patchValue({
      organizationId: invoice.organizationId ?? null,
      warehouseId: invoice.warehouseId ?? null,
      counterpartyId: invoice.counterpartyId ?? null,
      contractId: invoice.contractId ?? null,
      number: invoice.number ?? '',
      issueDate: invoice.issueDate ?? '',
      dueDate: invoice.dueDate ?? '',
      postingDateTime: invoice.postingDateTime?.slice(0, DATE_TIME_INPUT_LENGTH) ?? '',
      buyerReference: invoice.buyerReference ?? '',
      note: invoice.note ?? '',
    });
    this.form.markAsPristine();
    this.edited.set(false);
    if (invoice.status === 'DRAFT') {
      this.form.enable({ emitEvent: false });
    } else {
      this.form.disable({ emitEvent: false });
    }
  }

  private requireWarehouse(required: boolean): void {
    const control = this.form.controls.warehouseId;
    control.setValidators(required ? Validators.required : null);
    control.updateValueAndValidity({ emitEvent: false });
  }

  /** The response names the currency by code; the form needs its id. */
  private matchCurrency(invoice: Invoice | null, currencies: readonly Currency[]): void {
    const currencyId = currencies.find((currency) => currency.code === invoice?.currencyCode)?.id;
    if (currencyId !== undefined && this.form.controls.currencyId.value === null) {
      this.form.controls.currencyId.setValue(currencyId);
    }
  }

  private toRequest(): InvoiceRequest {
    const value = this.form.getRawValue();
    return {
      organizationId: this.isAdmin() ? (value.organizationId ?? undefined) : undefined,
      counterpartyId: requiredValue(value.counterpartyId),
      contractId: requiredValue(value.contractId),
      warehouseId: value.warehouseId ?? undefined,
      number: this.kind.numberedOnPosting
        ? undefined
        : requiredValue(optionalText(value.number) ?? null),
      issueDate: requiredValue(value.issueDate),
      dueDate: optionalText(value.dueDate),
      postingDateTime: value.postingDateTime
        ? `${value.postingDateTime}${SECONDS_SUFFIX}`
        : undefined,
      currencyId: requiredValue(value.currencyId),
      buyerReference: optionalText(value.buyerReference),
      note: optionalText(value.note),
      lines: value.lines.map(toLineRequest),
    };
  }
}

function serverTotals(invoice: Invoice): InvoiceTotals {
  return {
    totalNet: invoice.totalNet ?? 0,
    totalVat: invoice.totalVat ?? 0,
    totalGross: invoice.totalGross ?? 0,
    vatBreakdown: (invoice.vatBreakdown ?? []) as readonly VatGroup[],
  };
}
