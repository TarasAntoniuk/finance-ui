import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { BankAccount } from '../../../core/api/models';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { ReferenceDataApi } from '../../reference-data/reference-data.api';
import { BankAccountsApi } from './bank-accounts.api';
import { BankAccountsPage } from './bank-accounts-page';

const ORG_ACCOUNT: BankAccount = {
  id: 1,
  accountNumber: 'ES01',
  holderType: 'ORGANIZATION',
  holderId: 1,
  isDefault: true,
  status: 'ACTIVE',
};
const COUNTERPARTY_ACCOUNT: BankAccount = {
  id: 2,
  accountNumber: 'ES02',
  holderType: 'COUNTERPARTY',
  holderId: 5,
  status: 'INACTIVE',
};

describe('BankAccountsPage', () => {
  const api = { list: vi.fn(), setDefault: vi.fn(), unsetDefault: vi.fn(), changeStatus: vi.fn() };
  const actions = { run: vi.fn().mockResolvedValue(true), report: vi.fn() };

  function render(): ComponentFixture<BankAccountsPage> {
    vi.clearAllMocks();
    api.list.mockReturnValue(of([ORG_ACCOUNT, COUNTERPARTY_ACCOUNT]));
    TestBed.configureTestingModule({
      imports: [BankAccountsPage],
      providers: [
        { provide: BankAccountsApi, useValue: api },
        { provide: ActionRunner, useValue: actions },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        { provide: AuthService, useValue: { canWrite: signal(true) } },
        {
          provide: ReferenceDataApi,
          useValue: {
            organizations: () => of([{ id: 1, name: 'Bronya LLC' }]),
            counterparties: () => of([{ id: 5, name: 'Landlord' }]),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(BankAccountsPage);
    fixture.detectChanges();
    return fixture;
  }

  const page = (fixture: ComponentFixture<BankAccountsPage>) =>
    fixture.componentInstance as unknown as {
      filterBy(filter: string): void;
      toggleDefault(account: BankAccount): Promise<void>;
    };

  it('shows holder names resolved from organizations and counterparties', () => {
    const text = (render().nativeElement as HTMLElement).textContent;

    expect(text).toContain('Bronya LLC');
    expect(text).toContain('Landlord');
    expect(text).toContain('ES01 ★');
  });

  it('filters by holder type on the client', () => {
    const fixture = render();

    page(fixture).filterBy('COUNTERPARTY');
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('ES02');
    expect(text).not.toContain('ES01');
  });

  it('removes the default flag from a default account and reloads', async () => {
    const fixture = render();
    api.unsetDefault.mockReturnValue(of({}));

    await page(fixture).toggleDefault(ORG_ACCOUNT);
    fixture.detectChanges();

    expect(api.unsetDefault).toHaveBeenCalledWith(1);
    expect(api.list).toHaveBeenCalledTimes(2);
  });
});
