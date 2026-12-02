import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ActionRunner } from '../../core/errors/action-runner';
import { BankDocument } from '../banking/bank-documents/bank-document';
import { DashboardData } from './dashboard-data';
import { DashboardPage, describeChange } from './dashboard-page';

const now = new Date();
const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
const doc = (amount: number, type: string, counterparty: string): BankDocument =>
  ({
    id: amount,
    status: 'POSTED',
    type,
    amount,
    transactionDateTime: `${thisMonth}-01T10:00:00`,
    counterparty: { name: counterparty },
  }) as BankDocument;

describe('DashboardPage', () => {
  function render() {
    TestBed.configureTestingModule({
      imports: [DashboardPage],
      providers: [
        provideRouter([]),
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        {
          provide: DashboardData,
          useValue: {
            load: () =>
              of({
                balances: {
                  grandTotalByCurrency: { EUR: 183282 },
                  accounts: [{ organizationName: 'Bronya LLC' }],
                },
                currency: 'EUR',
                receipts: [doc(12000, 'CUSTOMER_PAYMENT', 'Digital Market')],
                payments: [doc(1500, 'RENT', 'Landlord')],
                drafts: 2,
              }),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(DashboardPage);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('shows the headline figures in plain language', () => {
    const text = render();

    expect(text).toContain('Cash in the bank');
    expect(text).toContain('€183,282');
    expect(text).toContain('€12,000');
    expect(text).toContain('+€10,500');
  });

  it('names who paid and where the money went', () => {
    const text = render();

    expect(text).toContain('Digital Market');
    expect(text).toContain('Rent');
  });

  it('points at drafts waiting to be posted', () => {
    expect(render()).toContain('2 documents are waiting to be posted');
  });

  it('keeps account numbers off the overview', () => {
    expect(render()).not.toMatch(/SEED0|SWUA/);
  });
});

describe('describeChange', () => {
  it('describes growth, decline and missing history', () => {
    expect(describeChange(110, 100, 'Oct')).toBe('▲ 10% vs Oct');
    expect(describeChange(90, 100, 'Oct')).toBe('▼ 10% vs Oct');
    expect(describeChange(5, 0, 'Oct')).toBe('No data last month');
  });
});
