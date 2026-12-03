import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { formatDate, formatDateTime } from '../../../shared/format/date-time';
import { formatMoney } from '../../../shared/format/money';
import { DetailRow, DetailsList, optionalRow } from '../../../shared/ui/details-list/details-list';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { BankDocument, BankDocumentKind, typeLabel } from './bank-document';
import { TranslatePipe, translate } from '../../../core/i18n/translate';

export interface BankDocumentDetailsData {
  readonly kind: BankDocumentKind;
  readonly document: BankDocument;
}

@Component({
  selector: 'app-bank-document-details-dialog',
  imports: [MatDialogModule, MatButtonModule, StatusBadge, DetailsList, TranslatePipe],
  template: `
    <h2 mat-dialog-title class="details-title">
      {{ heading }}
      <app-status-badge [status]="document.status" />
    </h2>
    <mat-dialog-content>
      <app-details-list [rows]="rows" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>{{ 'action.close' | translate }}</button>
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
  protected readonly heading = translate(`${this.data.kind.texts}.heading`, {
    id: this.document.id,
  });
  protected readonly rows = detailRows(this.data.kind, this.document);
}

function detailRows(kind: BankDocumentKind, document: BankDocument): readonly DetailRow[] {
  const currency = document.currency?.code;
  const rows: (DetailRow | null)[] = [
    { label: translate('field.date'), value: formatDateTime(document.transactionDateTime) },
    { label: translate('field.type'), value: typeLabel(kind, document.type) },
    { label: translate('field.amount'), value: formatMoney(document.amount, currency) },
    optionalRow(translate('banking.documents.bankCommission'), document.bankCommission, (fee) =>
      formatMoney(fee, currency),
    ),
    optionalRow(translate('field.organization'), document.organization?.name),
    optionalRow(translate('field.account'), document.account?.accountNumber),
    optionalRow(translate('field.counterparty'), document.counterparty?.name),
    optionalRow(translate('field.contract'), document.contractNumber),
    optionalRow(
      translate('banking.documents.counterpartyAccount'),
      document.counterpartyBankAccount?.accountNumber,
    ),
    optionalRow(translate('banking.documents.purpose'), document.paymentPurpose),
    optionalRow(translate('field.description'), document.description),
    optionalRow(translate('banking.documents.valueDate'), document.valueDate, formatDate),
    optionalRow(kind.numberLabel, document.documentNumber),
    optionalRow(translate('banking.documents.paymentReference'), document.paymentReference),
    optionalRow(translate('banking.documents.bankReference'), document.bankReference),
    optionalRow(
      translate('banking.documents.externalTransactionId'),
      document.externalTransactionId,
    ),
    ...(document.allocations ?? []).map((allocation) => ({
      label: translate('banking.documents.settlesInvoice', { id: allocation.purchaseInvoiceId }),
      value: formatMoney(allocation.amount, currency),
    })),
  ];
  return rows.filter((row): row is DetailRow => row !== null);
}
