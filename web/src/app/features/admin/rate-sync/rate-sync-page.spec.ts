import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ActionRunner } from '../../../core/errors/action-runner';
import { Notifier } from '../../../core/errors/notifier';
import { Confirmation } from '../../../shared/ui/confirm-dialog/confirmation';
import { RateSyncApi } from './rate-sync.api';
import { RateSyncPage, SYNC_OPTIONS } from './rate-sync-page';

describe('RateSyncPage', () => {
  const api = { sync: vi.fn() };
  const notifier = { success: vi.fn() };
  const confirmation = { ask: vi.fn() };

  function render() {
    vi.clearAllMocks();
    api.sync.mockReturnValue(of({ success: true, saved: 31 }));
    TestBed.configureTestingModule({
      imports: [RateSyncPage],
      providers: [
        { provide: RateSyncApi, useValue: api },
        { provide: Notifier, useValue: notifier },
        { provide: Confirmation, useValue: confirmation },
        { provide: ActionRunner, useValue: { report: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(RateSyncPage);
    fixture.detectChanges();
    return fixture.componentInstance as unknown as { sync(option: object): Promise<void> };
  }

  it('syncs today without asking and reports how many rates arrived', async () => {
    await render().sync(SYNC_OPTIONS[0]);

    expect(api.sync).toHaveBeenCalledWith('daily');
    expect(notifier.success).toHaveBeenCalledWith('ECB sync finished: 31 new rates saved');
  });

  it('asks before the long history sync', async () => {
    const page = render();
    confirmation.ask.mockResolvedValue(false);

    await page.sync(SYNC_OPTIONS[1]);

    expect(api.sync).not.toHaveBeenCalled();
  });
});
