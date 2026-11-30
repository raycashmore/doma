import { describe, expect, it } from 'vitest';

import type { Id } from '../_generated/dataModel';
import { deviceInactivityLimitMs } from './model';
import { forgetTokenHandler, listRecipientsHandler, registerHandler } from './push';

// Fake tokens in Apple's shape.
const tokenA = 'a1'.repeat(32);
const tokenB = 'b2'.repeat(32);
const now = 1_800_000_000_000;

type Row = {
  _id: string;
  userId: string;
  lastUsedAt: number;
  push?: { token: string; environment: 'sandbox' | 'production' };
};

function createBackend(rows: Row[]) {
  const devices = new Map(rows.map((row) => [row._id, row]));
  const patched: string[] = [];
  const db = {
    normalizeId: (_table: string, id: string) => (devices.has(id) ? id : null),
    get: async (id: string) => devices.get(id) ?? null,
    patch: async (id: string, patch: Partial<Row>) => {
      patched.push(id);
      devices.set(id, { ...devices.get(id)!, ...patch });
    },
    query: () => ({
      withIndex: (index: string, apply: (q: unknown) => unknown) => {
        expect(index).toBe('by_push_token');
        let matches: (token: string | undefined) => boolean = () => false;
        apply({
          eq: (_field: string, value: string) => (matches = (token) => token === value),
          gt: (_field: string, value: string) => (matches = (token) => token !== undefined && token > value)
        });
        const found = () => [...devices.values()].filter((row) => matches(row.push?.token));
        return { collect: async () => found(), take: async (count: number) => found().slice(0, count) };
      }
    })
  };
  const ctx = (userId: string | null) =>
    ({ db, auth: { getUserIdentity: async () => (userId ? { subject: userId } : null) } }) as never;
  return { devices, patched, db, ctx };
}

const row = (id: string, overrides: Partial<Row> = {}): Row => ({
  _id: id,
  userId: 'user_1',
  lastUsedAt: now,
  ...overrides
});

describe('registering a push token', () => {
  it('stores the token on the caller’s own device', async () => {
    const backend = createBackend([row('device_1')]);

    await registerHandler(backend.ctx('user_1'), { deviceId: 'device_1', token: tokenA, environment: 'sandbox' });

    expect(backend.devices.get('device_1')?.push).toEqual({ token: tokenA, environment: 'sandbox' });
  });

  it('refuses a signed-out caller', async () => {
    const backend = createBackend([row('device_1')]);

    await expect(
      registerHandler(backend.ctx(null), { deviceId: 'device_1', token: tokenA, environment: 'sandbox' })
    ).rejects.toThrow('Not authenticated');
    expect(backend.patched).toEqual([]);
  });

  it.each([
    ['another person’s device', 'user_2', 'device_1'],
    ['a device that no longer exists', 'user_1', 'device_gone']
  ])('changes nothing for %s', async (_label, userId, deviceId) => {
    const backend = createBackend([row('device_1')]);

    await registerHandler(backend.ctx(userId), { deviceId, token: tokenA, environment: 'sandbox' });

    expect(backend.patched).toEqual([]);
  });

  it.each(['', 'not-hex'.repeat(10), 'a1'.repeat(31), 'a1'.repeat(101)])(
    'rejects a malformed token without repeating it (%#)',
    async (token) => {
      const backend = createBackend([row('device_1')]);

      await expect(
        registerHandler(backend.ctx('user_1'), { deviceId: 'device_1', token, environment: 'sandbox' })
      ).rejects.toThrow(/^Invalid push token$/);
      expect(backend.patched).toEqual([]);
    }
  );

  it('moves a token off older logins, so one installation is alerted once', async () => {
    const push = { token: tokenA, environment: 'sandbox' as const };
    const backend = createBackend([row('device_old', { userId: 'user_2', push }), row('device_new')]);

    await registerHandler(backend.ctx('user_1'), { deviceId: 'device_new', ...push });

    expect(backend.devices.get('device_old')?.push).toBeUndefined();
    expect(backend.devices.get('device_new')?.push).toEqual(push);
  });

  it('writes nothing when the registration has not changed', async () => {
    const push = { token: tokenA, environment: 'sandbox' as const };
    const backend = createBackend([row('device_1', { push })]);

    await registerHandler(backend.ctx('user_1'), { deviceId: 'device_1', ...push });

    expect(backend.patched).toEqual([]);
  });
});

describe('alert recipients', () => {
  it('lists registered devices that are still in use', async () => {
    const backend = createBackend([
      row('device_1', { push: { token: tokenA, environment: 'production' } }),
      row('device_unregistered'),
      row('device_quiet', {
        lastUsedAt: now - deviceInactivityLimitMs - 1,
        push: { token: tokenB, environment: 'production' }
      })
    ]);

    await expect(listRecipientsHandler({ db: backend.db } as never, now)).resolves.toEqual([
      { deviceId: 'device_1', userId: 'user_1', token: tokenA, environment: 'production' }
    ]);
  });

  it('forgets a refused token but not a newer one', async () => {
    const backend = createBackend([row('device_1', { push: { token: tokenB, environment: 'sandbox' } })]);
    const deviceId = 'device_1' as Id<'devices'>;

    await forgetTokenHandler(backend.ctx('user_1'), { deviceId, token: tokenA });
    expect(backend.devices.get('device_1')?.push?.token).toBe(tokenB);

    await forgetTokenHandler(backend.ctx('user_1'), { deviceId, token: tokenB });
    expect(backend.devices.get('device_1')?.push).toBeUndefined();
  });
});
