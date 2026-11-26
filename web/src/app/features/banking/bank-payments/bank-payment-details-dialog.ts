import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { formatDate, formatDateTime } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { BankPayment, paymentTypeLabel } from './bank-payment';

interface DetailRow {
  readonly label: string;
  readonly value: string;
}

@Component({
  selector: 'app-bank-payment-details-dialog',
  imports: [MatDialogModule, MatButtonModule, StatusBadge],
  template: `
    <h2 mat-dialog-title class="details__title">
      Payment #{{ payment.id }}
      <app-status-badge [status]="payment.status" />
    </h2>
    <mat-dialog-content>
      <dl class="details">
        @for (row of rows; track row.label) {
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        }
      </dl>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    .details__title {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .details {
      display: grid;
      grid-template-columns: minmax(120px, max-content) 1fr;
      gap: 8px 16px;
      margin: 0;
    }
    dt {
      color: var(--mat-sys-on-surface-variant);
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class BankPaymentDetailsDialog {
  protected readonly payment = inject<BankPayment>(MAT_DIALOG_DATA);
  protected readonly rows: readonly DetailRow[] = detailRows(this.payment);
}

function detailRows(payment: BankPayment): DetailRow[] {
  const rows: (DetailRow | null)[] = [
    { label: 'Date', value: formatDateTime(payment.transactionDateTime) },
    { label: 'Type', value: paymentTypeLabel(payment.paymentType) },
    { label: 'Amount', value: formatMoney(payment.amount, payment.currency?.code) },
    optional('Bank commission', payment.bankCommission, (fee) =>
      formatMoney(fee, payment.currency?.code),
    ),
    optional('Organization', payment.organization?.name),
    optional('Account', payment.account?.accountNumber),
    optional('Counterparty', payment.counterparty?.name),
    optional('Counterparty account', payment.counterpartyBankAccount?.accountNumber),
    optional('Purpose', payment.paymentPurpose),
    optional('Description', payment.description),
    optional('Value date', payment.valueDate, formatDate),
    optional('Document number', payment.outgoingDocumentNumber),
    optional('Payment reference', payment.paymentReference),
    optional('Bank reference', payment.bankReference),
    optional('External transaction ID', payment.externalTransactionId),
  ];
  return rows.filter((row): row is DetailRow => row !== null);
}

function optional<T>(
  label: string,
  value: T | null | undefined,
  format: (value: T) => string = String,
): DetailRow | null {
  return value === null || value === undefined || value === ''
    ? null
    : { label, value: format(value) };
}
