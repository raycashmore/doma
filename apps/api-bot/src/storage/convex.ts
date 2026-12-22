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
  const client = config.convexUrl ? new ConvexHttpClient(config.convexUrl, { logger: false }) : undefined;
  const auth = { serviceToken: config.botServiceToken };

  function storageClient() {
    if (!client) throw new Error('CONVEX_URL is required for bot storage');
    return client;
  }

  return {
    async savePairingToken(record) {
      await storageClient().mutation(savePairingToken, { ...auth, record });
    },
    async consumePairingToken(tokenHash, now = Date.now()) {
      return storageClient().mutation(consumePairingToken, { ...auth, tokenHash, now });
    },
    async upsertChannelLink(record) {
      await storageClient().mutation(upsertChannelLink, { ...auth, record });
    },
    async revokeChannelLink(clerkUserId, provider, now = Date.now()) {
      await storageClient().mutation(revokeChannelLink, { ...auth, clerkUserId, provider, now });
    },
    async getActiveChannelLinkForUser(clerkUserId, provider) {
      return storageClient().query(getActiveChannelLinkForUser, { ...auth, clerkUserId, provider });
    },
    async getActiveChannelLinkByProviderUser(provider, providerUserId) {
      return storageClient().query(getActiveChannelLinkByProviderUser, { ...auth, provider, providerUserId });
    },
    async saveNotificationAttempt(record) {
      await storageClient().mutation(saveNotificationAttempt, { ...auth, record });
    }
  };
}
