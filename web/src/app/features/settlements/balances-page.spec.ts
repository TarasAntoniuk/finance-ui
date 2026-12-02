import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ActionRunner } from '../../core/errors/action-runner';
import { Viewport } from '../../core/layout/viewport';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { BalancesPage } from './balances-page';
import { CounterpartyBalance, OpenItem } from './settlement';
import { SettlementDocuments } from './settlement-documents';
import { SettlementsApi } from './settlements.api';

const OVERDUE_INVOICE: OpenItem = {
  documentType: 'PurchaseInvoice',
  documentId: 4,
  contractId: 3,
  contractType: 'SUPPLIER',
  contractNumber: 'MAIN',
  currencyCode: 'EUR',
  dueDate: '2026-10-31',
  openAmount: 531.68,
  overdue: true,
};

const BALANCES: readonly CounterpartyBalance[] = [
  {
    counterpartyId: 10,
    counterpartyName: 'Brightdesk',
    currencyCode: 'EUR',
    balance: 651.2,
    overdue: 531.68,
    contracts: [
      {
        contractId: 3,
        contractNumber: 'MAIN',
        contractType: 'SUPPLIER',
        balance: 651.2,
        overdue: 531.68,
        documents: [OVERDUE_INVOICE],
      },
    ],
  },
  {
    counterpartyId: 11,
    counterpartyName: 'Keystone',
    currencyCode: 'EUR',
    balance: -500,
    overdue: 0,
    contracts: [
      {
        contractId: 5,
        contractNumber: '2026/15',
        contractType: 'SUPPLIER',
        balance: -500,
        overdue: 0,
        documents: [],
      },
    ],
  },
];

describe('BalancesPage', () => {
  const api = { balances: vi.fn() };
  const documents = { open: vi.fn() };

  function render(admin = false): ComponentFixture<BalancesPage> {
    vi.clearAllMocks();
    api.balances.mockReturnValue(of(BALANCES));
    TestBed.configureTestingModule({
      imports: [BalancesPage],
      providers: [
        { provide: SettlementsApi, useValue: api },
        { provide: SettlementDocuments, useValue: documents },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        { provide: AuthService, useValue: { isAdmin: signal(admin) } },
        {
          provide: ReferenceDataApi,
          useValue: { organizations: () => of([{ id: 3, name: 'Bronya LLC' }]) },
        },
      ],
    });
    const fixture = TestBed.createComponent(BalancesPage);
    fixture.detectChanges();
    return fixture;
  }

  const element = (fixture: ComponentFixture<BalancesPage>) => fixture.nativeElement as HTMLElement;
  const text = (fixture: ComponentFixture<BalancesPage>) => element(fixture).textContent ?? '';

  it('totals each currency at the top with what is overdue', () => {
    const fixture = render();

    expect(api.balances).toHaveBeenCalledWith(null);
    expect(text(fixture)).toContain('151.20');
    expect(text(fixture)).toContain('Net: we owe');
  });

  it('shows one panel per counterparty with its net balance and state', () => {
    const fixture = render();

    expect(element(fixture).querySelectorAll('mat-expansion-panel').length).toBe(2);
    expect(text(fixture)).toContain('Brightdesk');
    expect(text(fixture)).toContain('651.20 EUR we owe · 531.68 EUR overdue');
    expect(text(fixture)).toContain('Overdue');
    expect(text(fixture)).toContain('500.00 EUR owed to us');
    expect(text(fixture)).not.toContain('-500.00');
  });

  it('breaks a counterparty down by contract', () => {
    const fixture = render();

    expect(text(fixture)).toContain('Contract MAIN · Supplier');
    expect(text(fixture)).toContain('Contract 2026/15 · Supplier');
  });

  it('opens the document behind an open item', async () => {
    const fixture = render();

    await (
      fixture.componentInstance as unknown as { openDocument(item: OpenItem): Promise<void> }
    ).openDocument(OVERDUE_INVOICE);

    expect(documents.open).toHaveBeenCalledWith(OVERDUE_INVOICE);
  });

  it('shows the organization filter to admins only', () => {
    expect(text(render(false))).not.toContain('Organization');
    TestBed.resetTestingModule();
    expect(text(render(true))).toContain('Organization');
  });
});
