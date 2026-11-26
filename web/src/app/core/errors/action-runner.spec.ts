import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { SessionExpiredError } from '../auth/session-expired-error';
import { ActionRunner } from './action-runner';
import { Notifier } from './notifier';

describe('ActionRunner', () => {
  const notifier = { success: vi.fn(), error: vi.fn() };
  let runner: ActionRunner;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: Notifier, useValue: notifier }] });
    runner = TestBed.inject(ActionRunner);
  });

  it('reports success', async () => {
    expect(await runner.run(of(null), 'Saved')).toBe(true);
    expect(notifier.success).toHaveBeenCalledWith('Saved');
  });

  it('reports the backend message on failure', async () => {
    const failure = new HttpErrorResponse({
      status: 409,
      error: { message: 'Insufficient balance' },
    });

    expect(
      await runner.run(
        throwError(() => failure),
        'Posted',
      ),
    ).toBe(false);
    expect(notifier.error).toHaveBeenCalledWith('Insufficient balance');
  });

  it('stays quiet when the session expired', () => {
    runner.report(new SessionExpiredError());

    expect(notifier.error).not.toHaveBeenCalled();
  });
});
