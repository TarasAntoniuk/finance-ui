import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Notifier } from './notifier';

describe('Notifier', () => {
  it('opens an error toast with the error style', async () => {
    const snackBar = { open: vi.fn() };
    TestBed.configureTestingModule({ providers: [{ provide: MatSnackBar, useValue: snackBar }] });

    TestBed.inject(Notifier).error('Insufficient balance');
    await vi.waitFor(() => expect(snackBar.open).toHaveBeenCalled());

    expect(snackBar.open).toHaveBeenCalledWith(
      'Insufficient balance',
      'Close',
      expect.objectContaining({ panelClass: 'notifier--error' }),
    );
  });
});
