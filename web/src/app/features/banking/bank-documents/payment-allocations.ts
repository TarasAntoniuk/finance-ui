import { Component, input } from '@angular/core';
import { FormArray, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { formatDate } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { OpenItem } from '../../purchases/settlements/settlement';
import {
  AllocationForm,
  allocatedTotal,
  allocationForm,
  suggestedAmount,
} from './payment-allocation-form';

/**
 * Invoices a supplier payment settles. The parent owns the form array; this block offers the
 * counterparty's unpaid invoices and fills each new row with what fits.
 */
@Component({
  selector: 'app-payment-allocations',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <section class="allocations" aria-label="Invoices settled">
      <h3 class="allocations__title">Invoices settled</h3>
      <p class="allocations__hint">
        Leave empty to settle unpaid invoices oldest due date first. Whatever is left of the payment
        becomes a prepayment.
      </p>

      @for (allocation of allocations().controls; track allocation; let index = $index) {
        <div class="allocation" [formGroup]="allocation">
          <div class="allocation__invoice">
            <span>{{ invoiceLabel(allocation.controls.purchaseInvoiceId.value) }}</span>
            <span class="allocation__meta">{{
              invoiceMeta(allocation.controls.purchaseInvoiceId.value)
            }}</span>
          </div>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Amount</mat-label>
            <input
              matInput
              type="number"
              inputmode="decimal"
              step="0.01"
              formControlName="amount"
            />
            <mat-error>Above 0, at most the open amount</mat-error>
          </mat-form-field>
          <button mat-icon-button type="button" aria-label="Remove invoice" (click)="remove(index)">
            <mat-icon>close</mat-icon>
          </button>
        </div>
      }

      @if (available().length > 0) {
        <mat-form-field appearance="outline" class="allocations__add" subscriptSizing="dynamic">
          <mat-label>Add an unpaid invoice</mat-label>
          <mat-select
            [value]="null"
            (selectionChange)="add($event.value); $event.source.value = null"
          >
            @for (invoice of available(); track invoice.documentId) {
              <mat-option [value]="invoice.documentId">
                {{ invoiceLabel(invoice.documentId) }} · {{ invoiceMeta(invoice.documentId) }}
              </mat-option>
            }
          </mat-select>
        </mat-form-field>
      } @else if (invoices().length === 0) {
        <p class="allocations__hint">No unpaid invoices for this counterparty.</p>
      }

      @if (allocations().length > 0) {
        <p class="allocations__total" [class.allocations__total--error]="exceeded()">
          Allocated {{ money(allocated()) }} of {{ money(paymentAmount()) }}
          @if (exceeded()) {
            — more than the payment amount
          }
        </p>
      }
    </section>
  `,
  styles: `
    .allocations {
      padding: 12px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 4px;
    }
    .allocations__title {
      margin: 0 0 4px;
      font: var(--mat-sys-title-small);
    }
    .allocations__hint {
      margin: 0 0 12px;
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .allocation {
      display: grid;
      grid-template-columns: 1fr minmax(110px, 160px) auto;
      gap: 8px;
      align-items: center;
      margin-bottom: 8px;
    }
    .allocation__invoice {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .allocation__meta {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .allocations__add {
      width: 100%;
    }
    .allocations__total {
      margin: 8px 0 0;
      font-variant-numeric: tabular-nums;
    }
    .allocations__total--error {
      color: var(--mat-sys-error);
    }
  `,
})
export class PaymentAllocations {
  readonly allocations = input.required<FormArray<AllocationForm>>();
  /** The counterparty's unpaid invoices. */
  readonly invoices = input.required<readonly OpenItem[]>();
  readonly paymentAmount = input.required<number | null>();
  readonly currencyCode = input('');
  /** Recomputes when the parent's form value changes. */
  readonly allocated = input.required<number>();
  readonly exceeded = input(false);

  /** A method, not a computed: the form array is not a signal. */
  protected available(): readonly OpenItem[] {
    const chosen = new Set(
      this.allocations().controls.map((row) => row.controls.purchaseInvoiceId.value),
    );
    return this.invoices().filter((invoice) => !chosen.has(invoice.documentId));
  }

  protected add(invoiceId: number | null): void {
    const invoice = this.invoices().find((candidate) => candidate.documentId === invoiceId);
    if (!invoice) {
      return;
    }
    const rows = this.allocations();
    const amount = suggestedAmount(
      invoice.openAmount,
      this.paymentAmount(),
      allocatedTotal(rows.getRawValue()),
    );
    rows.push(allocationForm(invoice.documentId, amount || null, invoice.openAmount));
    rows.markAsDirty();
  }

  protected remove(index: number): void {
    this.allocations().removeAt(index);
    this.allocations().markAsDirty();
  }

  protected invoiceLabel(invoiceId: number): string {
    return `Invoice #${invoiceId}`;
  }

  protected invoiceMeta(invoiceId: number): string {
    const invoice = this.invoices().find((candidate) => candidate.documentId === invoiceId);
    if (!invoice) {
      return 'No longer open';
    }
    const due = invoice.dueDate ? `due ${formatDate(invoice.dueDate)}` : 'no due date';
    return `${due} · ${this.money(invoice.openAmount)} open`;
  }

  protected money(amount: number | null): string {
    return formatMoney(amount, this.currencyCode());
  }
}
