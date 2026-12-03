import { TranslatePipe, translate } from '../../core/i18n/translate';
import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, filter, firstValueFrom, map, startWith, switchMap } from 'rxjs';
import { Currency, Item } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { errorMessage } from '../../core/errors/error-message';
import { Notifier } from '../../core/errors/notifier';
import { optionalText, requiredValue } from '../../shared/forms/form-values';
import { VAT_CATEGORY_LABELS, formatPercent } from '../../shared/format/item-codes';
import { formatMoney } from '../../shared/format/money';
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

const SECONDS_SUFFIX = ':00';
const DATE_TIME_INPUT_LENGTH = 16;
const MAX_INVOICE_NUMBER = 50;
const MAX_BUYER_REFERENCE = 100;
const MAX_NOTE = 500;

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
  private readonly referenceData = inject(ReferenceDataApi);
  private readonly notifier = inject(Notifier);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  /** Route parameter; absent on `<kind route>/new`. */
  readonly id = input<string>();

  protected readonly kind = inject(INVOICE_KIND);
  protected readonly backRoute = this.kind.route;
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
    this.form.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.edited.set(this.edited() || this.form.dirty));
    this.form.controls.counterpartyId.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.form.controls.contractId.reset());
    effect(() => this.matchCurrency(this.invoice(), this.currencies()));
  }

  protected lineNet(index: number): string {
    const line = this.formValue().lines[index];
    return formatMoney(line ? lineNet(line.quantity, line.unitPriceNet) : null);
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

  protected removeLine(index: number): void {
    if (this.lines.length > 1) {
      this.lines.removeAt(index);
      this.lines.markAsDirty();
    }
  }

  protected money(amount: number | undefined): string {
    return formatMoney(amount, this.currencyCode());
  }

  protected vatLabel(category: string, rate: number): string {
    return `${category} · ${formatPercent(rate)}`;
  }

  protected async save(): Promise<void> {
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

  private show(invoice: Invoice): void {
    this.loading.set(false);
    this.invoice.set(invoice);
    this.lines.clear({ emitEvent: false });
    (invoice.lines ?? []).forEach((line) =>
      this.lines.push(invoiceLineForm(line), { emitEvent: false }),
    );
    this.form.patchValue({
      organizationId: invoice.organizationId ?? null,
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
