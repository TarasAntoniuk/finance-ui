import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { formDialogSize } from '../../../shared/ui/dialog-size';
import {
  BankDocumentDetailsData,
  BankDocumentDetailsDialog,
} from '../../banking/bank-documents/bank-document-details-dialog';
import { PAYMENTS } from '../../banking/bank-documents/bank-document-kinds';
import { BankDocumentsApi } from '../../banking/bank-documents/bank-documents.api';
import { PURCHASE_INVOICES_ROUTE } from '../purchase-invoices/purchase-invoice';
import { INVOICE_DOCUMENT, OpenItem, PAYMENT_DOCUMENT } from './settlement';

/** Opens the document behind an open item: an invoice in its editor, a payment in its details. */
@Injectable({ providedIn: 'root' })
export class SettlementDocuments {
  private readonly payments = inject(BankDocumentsApi);
  private readonly actions = inject(ActionRunner);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly isHandset = inject(Viewport).isHandset;

  async open(item: OpenItem): Promise<void> {
    if (item.documentType === INVOICE_DOCUMENT) {
      await this.router.navigate([PURCHASE_INVOICES_ROUTE, item.documentId]);
      return;
    }
    if (item.documentType === PAYMENT_DOCUMENT) {
      await this.showPayment(item.documentId);
    }
  }

  private async showPayment(id: number): Promise<void> {
    try {
      const document = await firstValueFrom(this.payments.get(PAYMENTS, id));
      this.dialog.open<BankDocumentDetailsDialog, BankDocumentDetailsData>(
        BankDocumentDetailsDialog,
        { data: { kind: PAYMENTS, document }, ...formDialogSize(this.isHandset()) },
      );
    } catch (error) {
      this.actions.report(error);
    }
  }
}
