import { afterEach, describe, expect, it, vi } from 'vitest';

import { runOnTimer } from './sync';

const handler = (runOnTimer as unknown as { _handler: (ctx: unknown, args: unknown) => Promise<unknown> })._handler;

// With no calendar credentials, a sync that goes ahead fails on the missing key.
function runTimer(cloudUrl: string, localOptIn: string) {
  vi.stubEnv('CONVEX_CLOUD_URL', cloudUrl);
  vi.stubEnv('SCHEDULE_TIMER_LOCAL', localOptIn);
  vi.stubEnv('GOOGLE_SA_KEY', '');
  return handler({}, {});
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the calendar timer', () => {
  it.each(['http://127.0.0.1:3210', 'http://localhost:3210'])('does not sync on the local backend %s', async (url) => {
    await expect(runTimer(url, '')).resolves.toBeNull();
  });

  it('syncs on a local backend that opts in', async () => {
    await expect(runTimer('http://127.0.0.1:3210', 'on')).rejects.toThrow('GOOGLE_SA_KEY');
  });

  it('syncs on a hosted deployment', async () => {
    await expect(runTimer('https://example.convex.cloud', '')).rejects.toThrow('GOOGLE_SA_KEY');
  });
});
