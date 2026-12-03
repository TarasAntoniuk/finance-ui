import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url';
import { BankDocument, BankDocumentRequest } from './bank-document';
import { PAYMENTS, RECEIPTS } from './bank-document-kinds';
import { BankDocumentsApi, fromDto, toDto } from './bank-documents.api';

const API = 'http://api.test';

describe('BankDocumentsApi', () => {
  let api: BankDocumentsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    api = TestBed.inject(BankDocumentsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists receipts and maps their kind-specific fields', () => {
    let documents: readonly BankDocument[] = [];
    api.list(RECEIPTS, { page: 1, size: 20 }).subscribe((page) => (documents = page.content));

    http
      .expectOne(`${API}/api/v1/bank-receipts?page=1&size=20`)
      .flush({ content: [{ id: 1, receiptType: 'REFUND', incomingDocumentNumber: 'IN-1' }] });

    expect(documents[0]).toMatchObject({ id: 1, type: 'REFUND', documentNumber: 'IN-1' });
  });

  it('reads one payment by id and maps its fields', () => {
    let document: BankDocument | undefined;
    api.get(PAYMENTS, 4).subscribe((found) => (document = found));

    http
      .expectOne(`${API}/api/v1/bank-payments/4`)
      .flush({ id: 4, paymentType: 'SUPPLIER_PAYMENT', outgoingDocumentNumber: 'OUT-4' });

    expect(document).toMatchObject({ id: 4, type: 'SUPPLIER_PAYMENT', documentNumber: 'OUT-4' });
  });

  it('lists by status through the status endpoint', () => {
    api.list(PAYMENTS, { page: 0, size: 10 }, 'DRAFT').subscribe();

    http.expectOne(`${API}/api/v1/bank-payments/status/DRAFT?page=0&size=10`).flush({});
  });

  it('sends a payment with the backend field names', () => {
    api
      .create(PAYMENTS, { type: 'RENT', documentNumber: 'OUT-1' } as BankDocumentRequest)
      .subscribe();

    const request = http.expectOne(`${API}/api/v1/bank-payments`);
    expect(request.request.body).toEqual({ paymentType: 'RENT', outgoingDocumentNumber: 'OUT-1' });
    request.flush({ id: 3, paymentType: 'RENT' });
  });

  it.each([
    ['post', 'POST', '/7/post', () => api.post(RECEIPTS, 7)],
    ['unpost', 'POST', '/7/unpost', () => api.unpost(RECEIPTS, 7)],
    ['delete', 'DELETE', '/7', () => api.delete(RECEIPTS, 7)],
  ] as const)('%s sends %s to %s', (_action, method, suffix, call) => {
    (call() as Observable<unknown>).subscribe();

    const request = http.expectOne(`${API}/api/v1/bank-receipts${suffix}`);
    expect(request.request.method).toBe(method);
    request.flush(null);
  });
});

describe('document mapping', () => {
  it('round-trips the kind-specific fields', () => {
    const dto = toDto(RECEIPTS, { type: 'INVESTMENT', documentNumber: 'X' } as BankDocumentRequest);

    expect(dto).toEqual({ receiptType: 'INVESTMENT', incomingDocumentNumber: 'X' });
    expect(fromDto(RECEIPTS, dto)).toMatchObject({ type: 'INVESTMENT', documentNumber: 'X' });
  });

  it('names the allocated invoice by the field of each kind', () => {
    const allocations = [{ invoiceId: 21, amount: 400 }];
    const request = { type: 'CUSTOMER_PAYMENT', allocations } as unknown as BankDocumentRequest;

    expect(toDto(RECEIPTS, request)['allocations']).toEqual([{ salesInvoiceId: 21, amount: 400 }]);
    expect(toDto(PAYMENTS, { ...request, type: 'SUPPLIER_PAYMENT' })['allocations']).toEqual([
      { purchaseInvoiceId: 21, amount: 400 },
    ]);
    expect(
      fromDto(RECEIPTS, {
        receiptType: 'CUSTOMER_PAYMENT',
        allocations: [{ salesInvoiceId: 21, amount: 400 }],
      }).allocations,
    ).toEqual(allocations);
  });
});
