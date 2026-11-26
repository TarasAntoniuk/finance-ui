import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { BankDocument, BankDocumentKind } from '../banking/bank-documents/bank-document';
import { PAYMENTS, RECEIPTS } from '../banking/bank-documents/bank-document-kinds';
import { BankDocumentsApi } from '../banking/bank-documents/bank-documents.api';
import { isoDate } from '../reports/period';
import { BalanceReport, ReportsApi } from '../reports/reports.api';

export const TREND_MONTHS = 6;

export interface DashboardSource {
  readonly balances: BalanceReport;
  readonly currency: string;
  readonly receipts: readonly BankDocument[];
  readonly payments: readonly BankDocument[];
  readonly drafts: number;
}

/**
 * Loads what the dashboard needs for the caller's own organization: today's balances
 * and the documents of the last months, narrowed to the main currency.
 */
@Injectable({ providedIn: 'root' })
export class DashboardData {
  private readonly reports = inject(ReportsApi);
  private readonly documents = inject(BankDocumentsApi);
  private readonly organizationId = inject(AuthService).currentUser()?.organizationId ?? null;

  load(today: Date): Observable<DashboardSource> {
    const start = isoDate(new Date(today.getFullYear(), today.getMonth() - (TREND_MONTHS - 1), 1));
    const end = isoDate(today);
    return forkJoin({
      balances: this.reports.balances(end, this.organizationId),
      receipts: this.ownDocuments(RECEIPTS, start, end),
      payments: this.ownDocuments(PAYMENTS, start, end),
    }).pipe(map(({ balances, receipts, payments }) => summarise(balances, receipts, payments)));
  }

  private ownDocuments(kind: BankDocumentKind, start: string, end: string) {
    return this.documents
      .byDateRange(kind, start, end)
      .pipe(map((all) => all.filter((document) => this.isOwn(document))));
  }

  private isOwn(document: BankDocument): boolean {
    return this.organizationId === null || document.organization?.id === this.organizationId;
  }
}

/** The currency holding the most money; mixing currencies in one figure would be wrong. */
export function mainCurrency(balances: BalanceReport): string {
  const totals = Object.entries(balances.grandTotalByCurrency ?? {});
  totals.sort(([, a], [, b]) => Math.abs(b) - Math.abs(a));
  return totals[0]?.[0] ?? 'EUR';
}

function summarise(
  balances: BalanceReport,
  receipts: readonly BankDocument[],
  payments: readonly BankDocument[],
): DashboardSource {
  const currency = mainCurrency(balances);
  const posted = (documents: readonly BankDocument[]) =>
    documents.filter(
      (document) => document.status === 'POSTED' && document.currency?.code === currency,
    );
  const drafts = [...receipts, ...payments].filter((document) => document.status === 'DRAFT');
  return {
    balances,
    currency,
    receipts: posted(receipts),
    payments: posted(payments),
    drafts: drafts.length,
  };
}
