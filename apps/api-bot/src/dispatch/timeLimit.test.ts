import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { withTimeLimit } from './timeLimit.js';
import type { CapabilityRequest } from './types.js';

const request: CapabilityRequest = {
  userId: 'user_123',
  messageText: '/schedule',
  receivedAt: 1,
  providerContext: { provider: 'telegram', providerUserId: '789', providerChatId: '456' }
};
const fallback = { kind: 'reply', text: 'I could not handle that just now.' };

describe('withTimeLimit', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("passes on the capability's reply", async () => {
    const reply = { kind: 'reply' as const, text: 'Upcoming events' };

    await expect(withTimeLimit('schedule', async () => reply)(request)).resolves.toEqual(reply);
  });

  it('answers with the fallback when the capability fails', async () => {
    const capability = withTimeLimit('schedule', async () => {
      throw new Error('Convex down');
    });

    await expect(capability(request)).resolves.toEqual(fallback);
  });

  it('answers with the fallback when the capability is too slow', async () => {
    vi.useFakeTimers();
    const pending = withTimeLimit('schedule', () => new Promise(() => {}), 1_000)(request);
    await vi.advanceTimersByTimeAsync(1_000);

    await expect(pending).resolves.toEqual(fallback);
  });
});
