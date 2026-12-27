import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

import type { BotConfig } from '../config.js';
import type { CapabilityHandler } from '../dispatch/types.js';
import type { AddressableList, CreatedListItems, DefaultListSummary, ParsedListItems } from './listsCapability.js';
import { handleListsCapabilityRequest } from './listsCapability.js';

type Auth = { serviceToken: string };
type UserAuth = Auth & { clerkUserId: string };

const addressableListsForBot = makeFunctionReference<'query', UserAuth, AddressableList[]>(
  'lists/bot:addressableListsForBot'
);
const defaultListForBot = makeFunctionReference<'query', UserAuth, DefaultListSummary | null>(
  'lists/bot:defaultListForBot'
);
const parseListItemsForBot = makeFunctionReference<
  'action',
  Auth & { messageText: string; addressableLists: AddressableList[]; defaultListId: string | null },
  ParsedListItems
>('lists/bot:parseListItemsForBot');
const createListItemsForBot = makeFunctionReference<
  'mutation',
  UserAuth & { listPublicId: string; titles: string[] },
  CreatedListItems
>('lists/bot:createListItemsForBot');

export function createConvexListsCapability(config: BotConfig): CapabilityHandler {
  const auth = { serviceToken: config.botServiceToken };

  return (request) => {
    // One per message: a client queues its writes, so a stuck one would hold up later messages.
    const client = new ConvexHttpClient(config.convexUrl, { logger: false });
    return handleListsCapabilityRequest(request, {
      loadAddressableContext: async ({ userId }) => {
        const [lists, defaultList] = await Promise.all([
          client.query(addressableListsForBot, { ...auth, clerkUserId: userId }),
          client.query(defaultListForBot, { ...auth, clerkUserId: userId })
        ]);
        return { lists, defaultList };
      },
      parseItems: (input) => client.action(parseListItemsForBot, { ...auth, ...input }),
      createItems: ({ userId, listPublicId, titles }) =>
        client.mutation(createListItemsForBot, { ...auth, clerkUserId: userId, listPublicId, titles })
    });
  };
}
