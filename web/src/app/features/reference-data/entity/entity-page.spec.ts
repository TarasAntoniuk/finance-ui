import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Viewport } from '../../../core/layout/viewport';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { BANKS } from '../entities/banks';
import { EXCHANGE_RATES } from '../entities/exchange-rates';
import { ITEMS } from '../entities/items';
import { ORGANIZATIONS } from '../entities/organizations';
import { ENTITY_CONFIG, EntityConfig } from './entity-config';
import { EntityApi } from './entity.api';
import { EntityPage } from './entity-page';

const BANK_ROWS = Array.from({ length: 25 }, (_, index) => ({
  id: index + 1,
  name: `Bank ${index + 1}`,
  swiftCode: `SW${index}`,
  isActive: true,
}));

describe('EntityPage', () => {
  const api = {
    all: vi.fn(),
    page: vi.fn(),
    byDate: vi.fn(),
    setActive: vi.fn(),
    delete: vi.fn(),
  };
  const actions = { run: vi.fn().mockResolvedValue(true), report: vi.fn() };
  const confirmation = { ask: vi.fn() };

  function render(config: EntityConfig, role: 'ADMIN' | 'USER'): ComponentFixture<EntityPage> {
    vi.clearAllMocks();
    api.all.mockReturnValue(of(BANK_ROWS));
    api.page.mockReturnValue(
      of({
        content: [{ id: 1, name: 'Bronya LLC' }],
        metadata: { currentPage: 0, totalPages: 1, pageSize: 20, totalElements: 1 },
      }),
    );
    api.byDate.mockReturnValue(of([]));
    TestBed.configureTestingModule({
      imports: [EntityPage],
      providers: [
        { provide: ENTITY_CONFIG, useValue: config },
        { provide: EntityApi, useValue: api },
        { provide: ActionRunner, useValue: actions },
        { provide: Confirmation, useValue: confirmation },
        { provide: Viewport, useValue: { isHandset: signal(false) } },
        {
          provide: AuthService,
          useValue: { canWrite: signal(true), isAdmin: signal(role === 'ADMIN') },
        },
      ],
    });
    const fixture = TestBed.createComponent(EntityPage);
    fixture.detectChanges();
    return fixture;
  }

  const text = (fixture: ComponentFixture<EntityPage>) =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';
  const page = (fixture: ComponentFixture<EntityPage>) =>
    fixture.componentInstance as unknown as {
      filterByDate(date: string): void;
      searchFor(text: string): void;
      showActiveOnly(activeOnly: boolean): void;
      toggleActive(entity: { id: number; isActive?: boolean }): Promise<void>;
      remove(entity: { id: number }): Promise<void>;
    };

  it('pages an unpaged resource on the client', () => {
    const fixture = render(BANKS, 'ADMIN');

    expect(text(fixture)).toContain('Bank 20');
    expect(text(fixture)).not.toContain('Bank 21');
    expect(text(fixture)).toContain('1 – 20 of 25');
  });

  it('hides admin-only actions from users', () => {
    const fixture = render(BANKS, 'USER');

    expect(text(fixture)).not.toContain('New bank');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[aria-label="Row actions"]'),
    ).toBeNull();
  });

  it('lets users edit organizations but not create them', () => {
    const fixture = render(ORGANIZATIONS, 'USER');

    expect(api.page).toHaveBeenCalledWith(
      ORGANIZATIONS,
      { page: 0, size: 20 },
      { search: '', activeOnly: false },
    );
    expect(text(fixture)).not.toContain('New organization');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[aria-label="Row actions"]'),
    ).not.toBeNull();
  });

  it('switches to the date endpoint when a date is chosen', () => {
    const fixture = render(EXCHANGE_RATES, 'ADMIN');

    page(fixture).filterByDate('2026-11-26');
    fixture.detectChanges();

    expect(api.byDate).toHaveBeenCalledWith(EXCHANGE_RATES, '2026-11-26');
  });

  it('shows list filters only for resources that have them', () => {
    expect(text(render(BANKS, 'ADMIN'))).not.toContain('Active only');
    TestBed.resetTestingModule();
    expect(text(render(ITEMS, 'USER'))).toContain('Active only');
  });

  it('searches once typing pauses and starts from the first page', () => {
    vi.useFakeTimers();
    try {
      const fixture = render(ITEMS, 'USER');

      page(fixture).searchFor('con');
      page(fixture).searchFor('cons ');
      fixture.detectChanges();
      vi.advanceTimersByTime(300);
      fixture.detectChanges();

      expect(api.page).toHaveBeenLastCalledWith(
        ITEMS,
        { page: 0, size: 20 },
        { search: 'cons', activeOnly: false },
      );
      expect(api.page).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks for active entities only when the toggle is on', () => {
    const fixture = render(ITEMS, 'USER');

    page(fixture).showActiveOnly(true);
    fixture.detectChanges();

    expect(api.page).toHaveBeenLastCalledWith(
      ITEMS,
      { page: 0, size: 20 },
      { search: '', activeOnly: true },
    );
  });

  it('deactivates an active entity', async () => {
    const fixture = render(BANKS, 'ADMIN');
    api.setActive.mockReturnValue(of(null));

    await page(fixture).toggleActive({ id: 3, isActive: true });

    expect(api.setActive).toHaveBeenCalledWith(BANKS, 3, false);
  });

  it('deletes only after confirmation', async () => {
    const fixture = render(BANKS, 'ADMIN');
    confirmation.ask.mockResolvedValue(false);

    await page(fixture).remove({ id: 3 });

    expect(api.delete).not.toHaveBeenCalled();
  });
});
