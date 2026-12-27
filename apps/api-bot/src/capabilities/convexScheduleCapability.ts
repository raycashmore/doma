import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

import type { BotConfig } from '../config.js';
import type { CapabilityHandler } from '../dispatch/types.js';
import type { BotBriefingDeliverySlot, BotMorningBriefing, BotScheduleData } from './scheduleCapability.js';
import { handleScheduleCapabilityRequest } from './scheduleCapability.js';

type Auth = { serviceToken: string };
type BriefingInput = { localDate: string; timeZone: string; generatedAt: number };

const currentWeekForBot = makeFunctionReference<'query', Auth & { refreshToken: number }, BotScheduleData>(
  'schedule/queries:currentWeekForBot'
);
const briefingForBot = makeFunctionReference<
  'query',
  Auth & { briefingKind: 'morning'; localDate: string },
  BotMorningBriefing | null
>('briefing/generation:briefingForBot');
const generateAndStoreMorningBriefingForBot = makeFunctionReference<
  'action',
  Auth & BriefingInput,
  { briefing: BotMorningBriefing }
>('briefing/generation:generateAndStoreMorningBriefingForBot');
const renderMorningBriefingDeliveryPreviewForBot = makeFunctionReference<
  'action',
  Auth & BriefingInput & { slot: BotBriefingDeliverySlot },
  { briefing: BotMorningBriefing }
>('briefing/generation:renderMorningBriefingDeliveryPreviewForBot');
const recordBriefingDeliveryForBot = makeFunctionReference<
  'mutation',
  Auth & { briefingKey: string; recipientUserId: string; attemptedAt: number; status: 'sent' },
  unknown
>('briefing/generation:recordBriefingDeliveryForBot');

export function createConvexScheduleCapability(config: BotConfig): CapabilityHandler {
  const auth = { serviceToken: config.botServiceToken };

  return (request) => {
    // One per message: a client queues its writes, so a stuck one would hold up later messages.
    const client = new ConvexHttpClient(config.convexUrl, { logger: false });
    return handleScheduleCapabilityRequest(request, {
      loadCurrentWeek: () => client.query(currentWeekForBot, { ...auth, refreshToken: Date.now() }),
      loadMorningBriefing: ({ localDate }) =>
        client.query(briefingForBot, { ...auth, briefingKind: 'morning', localDate }),
      generateMorningBriefing: async (input) =>
        (await client.action(generateAndStoreMorningBriefingForBot, { ...auth, ...input })).briefing,
      loadMorningBriefingDeliveryPreview: async (input) =>
        (await client.action(renderMorningBriefingDeliveryPreviewForBot, { ...auth, ...input })).briefing,
      markMorningBriefingDelivered: (input) =>
        client.mutation(recordBriefingDeliveryForBot, { ...auth, ...input, status: 'sent' })
    });
  };
}
