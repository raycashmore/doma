import { getFunctionName } from 'convex/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BotConfig } from '../config.js';
import type { CapabilityRequest } from '../dispatch/types.js';
import { createConvexScheduleCapability } from './convexScheduleCapability.js';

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
  return createConvexScheduleCapability(config)({
    ...request,
    providerContext: { provider: 'telegram', providerUserId: '789', providerChatId: '456' }
  });
}

describe('createConvexScheduleCapability', () => {
  beforeEach(() => {
    convex.action.mockReset();
    convex.client.mockReset();
    convex.mutation.mockReset();
    convex.query.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('queries Convex and returns the schedule capability response', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-06T00:00:00.000Z'));
    convex.query.mockResolvedValue({
      events: [
        {
          googleEventId: 'event-1',
          start: Date.parse('2026-06-06T01:30:00.000Z'),
          end: Date.parse('2026-06-06T02:30:00.000Z'),
          allDay: false,
          title: 'School pickup',
          location: 'Main gate'
        }
      ]
    });

    const response = await ask({
      messageText: '/schedule upcoming',
      receivedAt: Date.parse('2026-06-06T00:00:00.000Z'),
      userId: 'user_123'
    });

    expect(response).toEqual({
      kind: 'reply',
      text: 'Upcoming events:\n- Sat, 6 June, 11:30 am: School pickup (Main gate)'
    });
    expect(convex.client).toHaveBeenCalledWith('https://convex.example.com');
    expect(convex.query).toHaveBeenCalledWith('schedule/queries:currentWeekForBot', {
      serviceToken: 'service-token',
      refreshToken: expect.any(Number)
    });
  });

  it("replays today's stored morning briefing and records delivery", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-05T22:00:00.000Z'));
    convex.query.mockResolvedValue({
      briefingKey: 'morning:2026-06-06',
      localDate: '2026-06-06',
      message: 'Morning briefing\nNormal day. No special requirements found.',
      shouldSend: true,
      generationStatus: 'deterministic'
    });
    convex.mutation.mockResolvedValue({ inserted: true });

    const response = await ask({
      command: 'briefing',
      messageText: '/briefing',
      receivedAt: Date.parse('2026-06-05T22:00:00.000Z'),
      userId: 'user_123'
    });

    expect(response).toEqual({
      kind: 'reply',
      text: 'Morning briefing\nNormal day. No special requirements found.'
    });
    expect(convex.query).toHaveBeenCalledWith('briefing/generation:briefingForBot', {
      serviceToken: 'service-token',
      briefingKind: 'morning',
      localDate: '2026-06-06'
    });
    expect(convex.action).not.toHaveBeenCalled();
    expect(convex.mutation).toHaveBeenCalledWith('briefing/generation:recordBriefingDeliveryForBot', {
      serviceToken: 'service-token',
      briefingKey: 'morning:2026-06-06',
      recipientUserId: 'user_123',
      attemptedAt: Date.parse('2026-06-05T22:00:00.000Z'),
      status: 'sent'
    });
  });

  it("generates today's morning briefing when none is stored", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-05T22:00:00.000Z'));
    convex.query.mockResolvedValue(null);
    convex.action.mockResolvedValue({
      briefing: {
        briefingKey: 'morning:2026-06-06',
        localDate: '2026-06-06',
        message: "Morning briefing\nToday's requirements\nPack / bring\n- memberA: Bring sports bag",
        shouldSend: true,
        generationStatus: 'ai'
      }
    });
    convex.mutation.mockResolvedValue({ inserted: true });

    const response = await ask({
      command: 'briefing',
      messageText: '/schedule briefing',
      receivedAt: Date.parse('2026-06-05T22:00:00.000Z'),
      userId: 'user_123'
    });

    expect(response).toEqual({
      kind: 'reply',
      text: "Morning briefing\nToday's requirements\nPack / bring\n- memberA: Bring sports bag"
    });
    expect(convex.action).toHaveBeenCalledWith('briefing/generation:generateAndStoreMorningBriefingForBot', {
      serviceToken: 'service-token',
      localDate: '2026-06-06',
      timeZone: 'Australia/Sydney',
      generatedAt: Date.parse('2026-06-05T22:00:00.000Z')
    });
    expect(convex.mutation).toHaveBeenCalledWith('briefing/generation:recordBriefingDeliveryForBot', {
      serviceToken: 'service-token',
      briefingKey: 'morning:2026-06-06',
      recipientUserId: 'user_123',
      attemptedAt: Date.parse('2026-06-05T22:00:00.000Z'),
      status: 'sent'
    });
  });

  it('renders a delivery preview for /schedule briefing afternoon without recording delivery', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-05T22:00:00.000Z'));
    convex.action.mockResolvedValue({
      briefing: {
        briefingKey: 'morning:2026-06-06',
        localDate: '2026-06-06',
        message: 'This afternoon:\n- Child A: Bring dancing shoes.',
        shouldSend: true,
        generationStatus: 'ai'
      }
    });

    const response = await ask({
      command: 'schedule',
      messageText: '/schedule briefing afternoon',
      receivedAt: Date.parse('2026-06-05T22:00:00.000Z'),
      userId: 'user_123'
    });

    expect(response).toEqual({
      kind: 'reply',
      text: 'This afternoon:\n- Child A: Bring dancing shoes.'
    });
    expect(convex.action).toHaveBeenCalledWith('briefing/generation:renderMorningBriefingDeliveryPreviewForBot', {
      serviceToken: 'service-token',
      localDate: '2026-06-06',
      timeZone: 'Australia/Sydney',
      generatedAt: Date.parse('2026-06-05T22:00:00.000Z'),
      slot: 'afternoon'
    });
    expect(convex.query).not.toHaveBeenCalledWith('briefing/generation:briefingForBot', expect.anything());
    expect(convex.mutation).not.toHaveBeenCalled();
  });

  it('renders a delivery preview for /briefing morning without recording delivery', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-05T22:00:00.000Z'));
    convex.action.mockResolvedValue({
      briefing: {
        briefingKey: 'morning:2026-06-06',
        localDate: '2026-06-06',
        message: 'Library bag today.\n\nThis morning:\n- Child A: Bring library bag.',
        shouldSend: true,
        generationStatus: 'ai'
      }
    });

    const response = await ask({
      command: 'briefing',
      messageText: '/briefing morning',
      receivedAt: Date.parse('2026-06-05T22:00:00.000Z'),
      userId: 'user_123'
    });

    expect(response).toEqual({
      kind: 'reply',
      text: 'Library bag today.\n\nThis morning:\n- Child A: Bring library bag.'
    });
    expect(convex.action).toHaveBeenCalledWith('briefing/generation:renderMorningBriefingDeliveryPreviewForBot', {
      serviceToken: 'service-token',
      localDate: '2026-06-06',
      timeZone: 'Australia/Sydney',
      generatedAt: Date.parse('2026-06-05T22:00:00.000Z'),
      slot: 'morning'
    });
    expect(convex.mutation).not.toHaveBeenCalled();
  });

  it('uses a separate client for each message', async () => {
    convex.query.mockResolvedValue({ events: [] });
    const capability = createConvexScheduleCapability(config);
    const request = {
      userId: 'user_123',
      messageText: '/schedule',
      receivedAt: 1,
      providerContext: { provider: 'telegram' as const, providerUserId: '789', providerChatId: '456' }
    };

    await capability(request);
    await capability(request);

    expect(convex.client).toHaveBeenCalledTimes(2);
  });
});
