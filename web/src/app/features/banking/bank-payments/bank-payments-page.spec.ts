import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Page } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { Notifier } from '../../../core/errors/notifier';
import { Viewport } from '../../../core/layout/viewport';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { BankPayment } from './bank-payment';
import { BankPaymentsApi } from './bank-payments.api';
import { BankPaymentsPage } from './bank-payments-page';

const DRAFT = {
  id: 1,
  status: 'DRAFT',
  paymentType: 'RENT',
  transactionDateTime: '2026-11-10T10:00:00',
  amount: 1200,
  counterparty: { id: 5, name: 'Landlord', code: 'L', type: 'SUPPLIER' },
  currency: { id: 2, code: 'EUR', name: 'Euro', numericCode: '978', minorUnit: 2 },
} as BankPayment;

function pageOf(...payments: BankPayment[]): Page<BankPayment> {
  return {
    content: payments,
    metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: payments.length },
  };
}

describe('BankPaymentsPage', () => {
  const api = { list: vi.fn(), post: vi.fn(), unpost: vi.fn(), delete: vi.fn() };
  const notifier = { success: vi.fn(), error: vi.fn() };
  const confirmation = { ask: vi.fn() };

  function render(role: 'ADMIN' | 'USER' | 'GUEST'): ComponentFixture<BankPaymentsPage> {
    vi.clearAllMocks();
    api.list.mockReturnValue(of(pageOf(DRAFT)));
    TestBed.configureTestingModule({
      imports: [BankPaymentsPage],
      providers: [
        { provide: BankPaymentsApi, useValue: api },
        { provide: Notifier, useValue: notifier },
        { provide: Confirmation, useValue: confirmation },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        {
          provide: AuthService,
          useValue: { canWrite: signal(role !== 'GUEST'), isAdmin: signal(role === 'ADMIN') },
        },
      ],
    });
    const fixture = TestBed.createComponent(BankPaymentsPage);
    fixture.detectChanges();
    return fixture;
  }

  function element(fixture: ComponentFixture<BankPaymentsPage>): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function page(fixture: ComponentFixture<BankPaymentsPage>) {
    return fixture.componentInstance as unknown as {
      post(p: BankPayment): Promise<void>;
      remove(p: BankPayment): Promise<void>;
      filterBy(status: string): void;
    };
  }

  it('loads the first page and renders its rows', () => {
    const fixture = render('USER');

    expect(api.list).toHaveBeenCalledWith({ page: 0, size: 20 }, undefined);
    expect(element(fixture).textContent).toContain('Landlord');
    expect(element(fixture).textContent).toContain('1,200.00 EUR');
  });

  it('hides the create button from guests', () => {
    expect(element(render('GUEST')).textContent).not.toContain('New payment');
    TestBed.resetTestingModule();
    expect(element(render('USER')).textContent).toContain('New payment');
  });

  it('reloads with the chosen status', () => {
    const fixture = render('USER');

    page(fixture).filterBy('POSTED');
    fixture.detectChanges();

    expect(api.list).toHaveBeenLastCalledWith({ page: 0, size: 20 }, 'POSTED');
  });

  it('posts a draft, reports success and reloads', async () => {
    const fixture = render('USER');
    api.post.mockReturnValue(of({ ...DRAFT, status: 'POSTED' }));

    await page(fixture).post(DRAFT);
    fixture.detectChanges();

    expect(api.post).toHaveBeenCalledWith(1);
    expect(notifier.success).toHaveBeenCalledWith('Payment posted');
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('deletes only after confirmation', async () => {
    const fixture = render('ADMIN');
    confirmation.ask.mockResolvedValue(false);

    await page(fixture).remove(DRAFT);

    expect(api.delete).not.toHaveBeenCalled();
  });
});
