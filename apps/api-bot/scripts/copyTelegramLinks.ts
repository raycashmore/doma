import { Redis } from '@upstash/redis';
import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';
import { z } from 'zod';

import { parseConfig } from '../src/config.js';
import { createConvexStorage } from '../src/storage/convex.js';

const userPrefix = 'bot:channel-link:user:telegram:';
const pointerPrefix = 'bot:channel-link:provider-user:telegram:';
const activeLink = z.object({
  clerkUserId: z.string(),
  provider: z.literal('telegram'),
  providerUserId: z.string(),
  providerChatId: z.string(),
  status: z.literal('active'),
  createdAt: z.number(),
  updatedAt: z.number(),
  displayLabel: z.string().optional()
});
const pointer = z.object({ clerkUserId: z.string(), provider: z.literal('telegram') });

async function main() {
  const mode = process.argv[2];
  const target = process.argv[3];
  if (!target || (mode !== '--check' && mode !== '--copy' && mode !== '--verify')) {
    throw new Error('Usage: copyTelegramLinks.ts --check|--copy|--verify <expected Convex URL>');
  }
  const config = parseConfig({ ...process.env, BOT_STORAGE_BACKEND: 'redis' });
  if (config.convexUrl !== target || !config.upstashRedisRestUrl || !config.upstashRedisRestToken) {
    throw new Error('Source credentials or expected Convex deployment do not match configuration');
  }

  const redis = new Redis({ url: config.upstashRedisRestUrl, token: config.upstashRedisRestToken });
  const convex = createConvexStorage(config);
  const seen = new Set<string>();
  let cursor = '0';
  const links: Array<z.infer<typeof activeLink>> = [];
  let skipped = 0;
  do {
    const [next, keys] = await redis.scan(cursor, { match: userPrefix + '*', count: 100 });
    cursor = next;
    for (const key of keys) {
      if (seen.has(key)) continue;
      seen.add(key);
      const link = activeLink.safeParse(await redis.get(key));
      if (!link.success || key !== userPrefix + link.data.clerkUserId) {
        skipped++;
        continue;
      }
      const record = link.data;
      const reverse = pointer.safeParse(await redis.get(pointerPrefix + record.providerUserId));
      if (!reverse.success || reverse.data.clerkUserId !== record.clerkUserId) {
        skipped++;
        continue;
      }

      links.push(record);
      if (links.length > 1000) throw new Error('Too many active links for the migration command');
    }
  } while (cursor !== '0');

  for (const record of links) {
    if (mode === '--copy') await convex.upsertChannelLink(record);
    if (mode !== '--check') {
      const [byUser, byProvider] = await Promise.all([
        convex.getActiveChannelLinkForUser(record.clerkUserId, record.provider),
        convex.getActiveChannelLinkByProviderUser(record.provider, record.providerUserId)
      ]);
      if (
        [byUser, byProvider].some(
          (link) =>
            link?.clerkUserId !== record.clerkUserId ||
            link.providerUserId !== record.providerUserId ||
            link.providerChatId !== record.providerChatId
        )
      ) {
        throw new Error('A copied Telegram link could not be verified in both lookup directions');
      }
    }
  }

  if (mode !== '--check') {
    const countActive = makeFunctionReference<'query', { serviceToken: string }, number>(
      'bot/storage:countActiveTelegramLinksForMigration'
    );
    const client = new ConvexHttpClient(target, { logger: false });
    const count = await client.query(countActive, { serviceToken: config.botServiceToken });
    if (count !== links.length) throw new Error('Convex active link count differs from Redis');
  }

  console.log(`Telegram links: ${links.length} active, ${skipped} skipped`);
}

main().catch(() => {
  console.error('Telegram link migration failed. Check the selected mode, credentials and deployment.');
  process.exitCode = 1;
});
