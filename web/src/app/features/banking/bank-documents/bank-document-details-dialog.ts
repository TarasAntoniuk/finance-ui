import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { formatDate, formatDateTime } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { capitalize } from '../../../shared/format/text';
import { DetailRow, DetailsList, optionalRow } from '../../../shared/ui/details-list/details-list';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { BankDocument, BankDocumentKind, typeLabel } from './bank-document';

export interface BankDocumentDetailsData {
  readonly kind: BankDocumentKind;
  readonly document: BankDocument;
}

@Component({
  selector: 'app-bank-document-details-dialog',
  imports: [MatDialogModule, MatButtonModule, StatusBadge, DetailsList],
  template: `
    <h2 mat-dialog-title class="details-title">
      {{ heading }}
      <app-status-badge [status]="document.status" />
    </h2>
    <mat-dialog-content>
      <app-details-list [rows]="rows" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    .details-title {
      display: flex;
      align-items: center;
      gap: 12px;
    }
  `,
})
export class BankDocumentDetailsDialog {
  private readonly data = inject<BankDocumentDetailsData>(MAT_DIALOG_DATA);

  protected readonly document = this.data.document;
  protected readonly heading = `${capitalize(this.data.kind.noun)} #${this.document.id}`;
  protected readonly rows = detailRows(this.data.kind, this.document);
}

function detailRows(kind: BankDocumentKind, document: BankDocument): readonly DetailRow[] {
  const currency = document.currency?.code;
  const rows: (DetailRow | null)[] = [
    { label: 'Date', value: formatDateTime(document.transactionDateTime) },
    { label: 'Type', value: typeLabel(kind, document.type) },
    { label: 'Amount', value: formatMoney(document.amount, currency) },
    optionalRow('Bank commission', document.bankCommission, (fee) => formatMoney(fee, currency)),
    optionalRow('Organization', document.organization?.name),
    optionalRow('Account', document.account?.accountNumber),
    optionalRow('Counterparty', document.counterparty?.name),
    optionalRow('Contract', document.contractNumber),
    optionalRow('Counterparty account', document.counterpartyBankAccount?.accountNumber),
    optionalRow('Purpose', document.paymentPurpose),
    optionalRow('Description', document.description),
    optionalRow('Value date', document.valueDate, formatDate),
    optionalRow(kind.numberLabel, document.documentNumber),
    optionalRow('Payment reference', document.paymentReference),
    optionalRow('Bank reference', document.bankReference),
    optionalRow('External transaction ID', document.externalTransactionId),
    ...(document.allocations ?? []).map((allocation) => ({
      label: `Settles invoice #${allocation.purchaseInvoiceId}`,
      value: formatMoney(allocation.amount, currency),
    })),
  ];
  return rows.filter((row): row is DetailRow => row !== null);
}
