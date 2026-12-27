import { getFunctionName } from 'convex/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { BotConfig } from '../config.js';
import type { CapabilityRequest } from '../dispatch/types.js';
import { createConvexListsCapability } from './convexListsCapability.js';

const convex = vi.hoisted(() => ({ action: vi.fn(), client: vi.fn(), mutation: vi.fn(), query: vi.fn() }));

vi.mock('convex/browser', () => ({
  ConvexHttpClient: class {
    constructor(url: string) {
      convex.client(url);
    }
    action = (reference: Reference, args: unknown) => convex.action(getFunctionName(reference), args);
    mutation = (reference: Reference, args: unknown) => convex.mutation(getFunctionName(reference), args);
    query = (reference: Reference, args: unknown) => convex.query(getFunctionName(reference), args);
  }
}));

type Reference = Parameters<typeof getFunctionName>[0];

const config = { convexUrl: 'https://convex.example.com', botServiceToken: 'service-token' } as BotConfig;

function ask(request: Omit<CapabilityRequest, 'providerContext'>) {
  return createConvexListsCapability(config)({
    ...request,
    providerContext: { provider: 'telegram', providerUserId: '789', providerChatId: '456' }
  });
}

const freeText = { userId: 'user_b', messageText: 'milk, bread, eggs', receivedAt: 1 };

describe('createConvexListsCapability', () => {
  beforeEach(() => {
    convex.action.mockReset();
    convex.client.mockReset();
    convex.mutation.mockReset();
    convex.query.mockReset();
  });

  it('parses against the addressable lists, creates in the default list, and returns a confirmation', async () => {
    convex.action.mockResolvedValue({ targetListId: null, items: ['milk', 'bread', 'eggs'] });
    convex.query.mockImplementation(async (name: string) => {
      if (name === 'lists/bot:defaultListForBot') return { publicId: 'list_shared', name: 'Shopping' };
      if (name === 'lists/bot:addressableListsForBot') return [{ id: 'list_shared', name: 'Shopping' }];
      return null;
    });
    convex.mutation.mockResolvedValue({
      list: { publicId: 'list_shared', name: 'Shopping' },
      items: [
        { id: 'i1', title: 'milk' },
        { id: 'i2', title: 'bread' },
        { id: 'i3', title: 'eggs' }
      ]
    });

    const response = await ask(freeText);

    expect(response).toEqual({
      kind: 'reply',
      text: 'Added 3 items to Shopping:\n• milk\n• bread\n• eggs'
    });
    expect(convex.client).toHaveBeenCalledWith('https://convex.example.com');
    expect(convex.query).toHaveBeenCalledWith('lists/bot:defaultListForBot', {
      serviceToken: 'service-token',
      clerkUserId: 'user_b'
    });
    expect(convex.query).toHaveBeenCalledWith('lists/bot:addressableListsForBot', {
      serviceToken: 'service-token',
      clerkUserId: 'user_b'
    });
    expect(convex.action).toHaveBeenCalledWith('lists/bot:parseListItemsForBot', {
      serviceToken: 'service-token',
      messageText: 'milk, bread, eggs',
      addressableLists: [{ id: 'list_shared', name: 'Shopping' }],
      defaultListId: 'list_shared'
    });
    expect(convex.mutation).toHaveBeenCalledWith('lists/bot:createListItemsForBot', {
      serviceToken: 'service-token',
      clerkUserId: 'user_b',
      listPublicId: 'list_shared',
      titles: ['milk', 'bread', 'eggs']
    });
  });

  it('uses a separate client for each message, so a stuck write holds up no one else', async () => {
    convex.action.mockResolvedValue({ targetListId: null, items: [] });
    convex.query.mockResolvedValue([]);
    const capability = createConvexListsCapability(config);
    const request = {
      ...freeText,
      providerContext: { provider: 'telegram' as const, providerUserId: '789', providerChatId: '456' }
    };

    await capability(request);
    await capability(request);

    expect(convex.client).toHaveBeenCalledTimes(2);
  });
});
