import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { UserSummary, UsersApi } from './users.api';
import { UsersPage } from './users-page';

const SELF: UserSummary = { id: 2, email: 'admin@example.com', role: 'ADMIN', isActive: true };
const GUEST: UserSummary = { id: 52, email: 'guest@example.com', role: 'GUEST', isActive: true };

describe('UsersPage', () => {
  const api = { list: vi.fn(), changeRole: vi.fn(), changeStatus: vi.fn() };
  const actions = { run: vi.fn().mockResolvedValue(true), report: vi.fn() };
  const confirmation = { ask: vi.fn() };

  function render(): ComponentFixture<UsersPage> {
    vi.clearAllMocks();
    api.list.mockReturnValue(
      of({
        content: [SELF, GUEST],
        metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: 2 },
      }),
    );
    TestBed.configureTestingModule({
      imports: [UsersPage],
      providers: [
        { provide: UsersApi, useValue: api },
        { provide: ActionRunner, useValue: actions },
        { provide: Confirmation, useValue: confirmation },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        { provide: AuthService, useValue: { currentUser: signal({ id: '2' }) } },
      ],
    });
    const fixture = TestBed.createComponent(UsersPage);
    fixture.detectChanges();
    return fixture;
  }

  const page = (fixture: ComponentFixture<UsersPage>) =>
    fixture.componentInstance as unknown as {
      changeRole(user: UserSummary, role: string): Promise<void>;
      toggleActive(user: UserSummary): Promise<void>;
    };

  it('marks the signed-in admin and offers them no actions', () => {
    const element = render().nativeElement as HTMLElement;

    expect(element.textContent).toContain('admin@example.com (you)');
    expect(element.querySelectorAll('[aria-label="Row actions"]').length).toBe(1);
  });

  it('changes a role only after confirmation', async () => {
    const fixture = render();
    confirmation.ask.mockResolvedValue(true);
    api.changeRole.mockReturnValue(of(null));

    await page(fixture).changeRole(GUEST, 'USER');

    expect(api.changeRole).toHaveBeenCalledWith(52, 'USER');
  });

  it('asks before deactivating', async () => {
    const fixture = render();
    confirmation.ask.mockResolvedValue(false);

    await page(fixture).toggleActive(GUEST);

    expect(api.changeStatus).not.toHaveBeenCalled();
  });

  it('reactivates without asking', async () => {
    const fixture = render();
    api.changeStatus.mockReturnValue(of(null));

    await page(fixture).toggleActive({ ...GUEST, isActive: false });

    expect(confirmation.ask).not.toHaveBeenCalled();
    expect(api.changeStatus).toHaveBeenCalledWith(52, true);
  });
});
