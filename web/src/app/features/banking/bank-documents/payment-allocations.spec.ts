import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray } from '@angular/forms';
import { OpenItem } from '../../purchases/settlements/settlement';
import { AllocationForm, allocatedTotal } from './payment-allocation-form';
import { PaymentAllocations } from './payment-allocations';

const INVOICES: readonly OpenItem[] = [
  { documentType: 'PurchaseInvoice', documentId: 12, openAmount: 400, dueDate: '2026-12-01' },
  { documentType: 'PurchaseInvoice', documentId: 13, openAmount: 900 },
];

@Component({
  imports: [PaymentAllocations],
  template: `
    <app-payment-allocations
      [allocations]="allocations"
      [invoices]="invoices"
      [paymentAmount]="amount()"
      currencyCode="EUR"
      [allocated]="allocated()"
    />
  `,
})
class Host {
  readonly allocations = new FormArray<AllocationForm>([]);
  readonly invoices = INVOICES;
  readonly amount = signal<number | null>(1000);
  readonly allocated = signal(0);
}

interface Block {
  add(invoiceId: number): void;
  remove(index: number): void;
  available(): readonly OpenItem[];
}

describe('PaymentAllocations', () => {
  let fixture: ComponentFixture<Host>;
  let block: Block;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Host] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    block = fixture.debugElement.children[0].componentInstance as Block;
  });

  const rows = () => fixture.componentInstance.allocations.getRawValue();

  it('prefills the open amount, then caps the next invoice by what is left', () => {
    block.add(12);
    block.add(13);

    expect(rows()).toEqual([
      { purchaseInvoiceId: 12, amount: 400 },
      { purchaseInvoiceId: 13, amount: 600 },
    ]);
    expect(allocatedTotal(rows())).toBe(1000);
  });

  it('offers each invoice once', () => {
    block.add(12);

    expect(block.available().map((invoice) => invoice.documentId)).toEqual([13]);
  });

  it('describes the invoice with its due date and open amount', () => {
    block.add(12);
    fixture.componentInstance.allocated.set(400);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Invoice #12');
    expect(text).toContain('due 01.12.2026 · 400.00 EUR open');
    expect(text).toContain('Allocated 400.00 EUR of 1,000.00 EUR');
  });

  it('removes a row', () => {
    block.add(12);
    block.remove(0);

    expect(rows()).toEqual([]);
  });
});
