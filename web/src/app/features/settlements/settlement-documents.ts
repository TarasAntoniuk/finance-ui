import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { formDialogSize } from '../../shared/ui/dialog-size';
import {
  BankDocumentDetailsData,
  BankDocumentDetailsDialog,
} from '../banking/bank-documents/bank-document-details-dialog';
import { BankDocumentKind } from '../banking/bank-documents/bank-document';
import { PAYMENTS, RECEIPTS } from '../banking/bank-documents/bank-document-kinds';
import { BankDocumentsApi } from '../banking/bank-documents/bank-documents.api';
import { PURCHASE_INVOICES, SALES_INVOICES } from '../invoices/invoice-kinds';
import {
  OpenItem,
  PAYMENT_DOCUMENT,
  PURCHASE_INVOICE_DOCUMENT,
  RECEIPT_DOCUMENT,
  SALES_INVOICE_DOCUMENT,
} from './settlement';

const INVOICE_ROUTES: Readonly<Record<string, string>> = {
  [PURCHASE_INVOICE_DOCUMENT]: PURCHASE_INVOICES.route,
  [SALES_INVOICE_DOCUMENT]: SALES_INVOICES.route,
};

const BANK_DOCUMENT_KINDS: Readonly<Record<string, BankDocumentKind>> = {
  [PAYMENT_DOCUMENT]: PAYMENTS,
  [RECEIPT_DOCUMENT]: RECEIPTS,
};

/** Opens the document behind an open item: an invoice in its editor, a bank document in its details. */
@Injectable({ providedIn: 'root' })
export class SettlementDocuments {
  private readonly bankDocuments = inject(BankDocumentsApi);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly isHandset = inject(Viewport).isHandset;

  async open(item: OpenItem): Promise<void> {
    const invoiceRoute = INVOICE_ROUTES[item.documentType];
    if (invoiceRoute) {
      await this.router.navigate([invoiceRoute, item.documentId]);
      return;
    }
    const bankKind = BANK_DOCUMENT_KINDS[item.documentType];
    if (bankKind) {
      await this.showBankDocument(bankKind, item.documentId);
    }
  }

  private async showBankDocument(kind: BankDocumentKind, id: number): Promise<void> {
    try {
      const document = await firstValueFrom(this.bankDocuments.get(kind, id));
      this.dialog.open<BankDocumentDetailsDialog, BankDocumentDetailsData>(
        BankDocumentDetailsDialog,
        { data: { kind, document }, ...formDialogSize(this.isHandset()) },
      );
    } catch (error) {
      this.actions.report(error);
    }
  }
}
