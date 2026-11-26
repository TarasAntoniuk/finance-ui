import { createAccessToken } from '../../../testing/access-token';
import { decodeAccessToken } from './access-token';

describe('decodeAccessToken', () => {
  it('reads the user from the backend claims', () => {
    const user = decodeAccessToken(createAccessToken({ role: 'USER', email: 'a@b.c', orgId: 7 }));

    expect(user).toMatchObject({ id: '2', email: 'a@b.c', role: 'USER', organizationId: 7 });
    expect(user?.expiresAt).toBeGreaterThan(Date.now());
  });

  it.each(['', 'not-a-jwt', 'a.%%%.c'])('returns null for a malformed token %#', (token) => {
    expect(decodeAccessToken(token)).toBeNull();
  });

  it('returns null for an unknown role', () => {
    const payload = btoa(JSON.stringify({ sub: '1', role: 'ROOT', exp: 1 }));

    expect(decodeAccessToken(`h.${payload}.s`)).toBeNull();
  });
});
