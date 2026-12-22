import type { BotConfig } from '../config.js';
import { createConvexStorage } from './convex.js';
import { createUpstashStorage } from './upstash.js';

export function createRuntimeStorage(config: BotConfig) {
  if (config.botStorageBackend === 'convex') return createConvexStorage(config);
  const redis = createUpstashStorage(config);
  if (config.botStorageBackend !== 'redis-read-only') return redis;

  async function rejectLinkWrite(): Promise<never> {
    throw new Error('Telegram pairing is temporarily unavailable');
  }

  return {
    ...redis,
    savePairingToken: rejectLinkWrite,
    consumePairingToken: rejectLinkWrite,
    upsertChannelLink: rejectLinkWrite,
    revokeChannelLink: rejectLinkWrite
  };
}

export type {
  BotStorage,
  ChannelLinkRecord,
  NotificationAttemptRecord,
  PairingTokenRecord,
  ProviderName
} from './types.js';
