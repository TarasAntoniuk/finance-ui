import { TestBed } from '@angular/core/testing';
import { TokenStorage } from './token-storage';

describe('TokenStorage', () => {
  let storage: TokenStorage;

  beforeEach(() => {
    localStorage.clear();
    storage = TestBed.inject(TokenStorage);
  });

  it('writes the token and drops the legacy refresh token', () => {
    localStorage.setItem('refreshToken', 'old');

    storage.write('token');

    expect(storage.read()).toBe('token');
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });

  it('clears the token', () => {
    storage.write('token');

    storage.clear();

    expect(storage.read()).toBeNull();
  });
});
