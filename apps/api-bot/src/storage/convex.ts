import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

import type { BotConfig } from '../config.js';
import type {
  BotStorage,
  ChannelLinkRecord,
  NotificationAttemptRecord,
  PairingTokenRecord,
  ProviderName
} from './types.js';

type Auth = { serviceToken: string };
type UserLink = { clerkUserId: string; provider: ProviderName };
type ProviderLink = { provider: ProviderName; providerUserId: string };

const savePairingToken = makeFunctionReference<'mutation', Auth & { record: PairingTokenRecord }, null>(
  'bot/storage:savePairingToken'
);
const consumePairingToken = makeFunctionReference<
  'mutation',
  Auth & { tokenHash: string; now: number },
  PairingTokenRecord | null
>('bot/storage:consumePairingToken');
const upsertChannelLink = makeFunctionReference<'mutation', Auth & { record: ChannelLinkRecord }, null>(
  'bot/storage:upsertChannelLink'
);
const revokeChannelLink = makeFunctionReference<'mutation', Auth & UserLink & { now: number }, null>(
  'bot/storage:revokeChannelLink'
);
const getActiveChannelLinkForUser = makeFunctionReference<'query', Auth & UserLink, ChannelLinkRecord | null>(
  'bot/storage:getActiveChannelLinkForUser'
);
const getActiveChannelLinkByProviderUser = makeFunctionReference<
  'query',
  Auth & ProviderLink,
  ChannelLinkRecord | null
>('bot/storage:getActiveChannelLinkByProviderUser');
const saveNotificationAttempt = makeFunctionReference<'mutation', Auth & { record: NotificationAttemptRecord }, null>(
  'bot/storage:saveNotificationAttempt'
);

export function createConvexStorage(config: BotConfig): BotStorage {
  const client = new ConvexHttpClient(config.convexUrl, { logger: false });
  const auth = { serviceToken: config.botServiceToken };

  return {
    async savePairingToken(record) {
      await client.mutation(savePairingToken, { ...auth, record });
    },
    async consumePairingToken(tokenHash, now = Date.now()) {
      return client.mutation(consumePairingToken, { ...auth, tokenHash, now });
    },
    async upsertChannelLink(record) {
      await client.mutation(upsertChannelLink, { ...auth, record });
    },
    async revokeChannelLink(clerkUserId, provider, now = Date.now()) {
      await client.mutation(revokeChannelLink, { ...auth, clerkUserId, provider, now });
    },
    async getActiveChannelLinkForUser(clerkUserId, provider) {
      return client.query(getActiveChannelLinkForUser, { ...auth, clerkUserId, provider });
    },
    async getActiveChannelLinkByProviderUser(provider, providerUserId) {
      return client.query(getActiveChannelLinkByProviderUser, { ...auth, provider, providerUserId });
    },
    async saveNotificationAttempt(record) {
      await client.mutation(saveNotificationAttempt, { ...auth, record });
    }
  };
}
