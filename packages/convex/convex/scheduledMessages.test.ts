import { afterEach, describe, expect, it, vi } from 'vitest';

import { runDueMorningBriefingDelivery } from './briefing/deliveryRunner';
import { deliverDueEmailRemindersForBot, runDueEmailReminderDelivery } from './email/deliveryRunner';
import { runDueSpendingInsightDelivery } from './insights/deliveryRunner';

type Handler = (ctx: unknown, args: unknown) => Promise<unknown>;

const jobs = {
  'briefing delivery': [runDueMorningBriefingDelivery, {}],
  'email reminder delivery': [runDueEmailReminderDelivery, {}],
  'the bot email reminder action': [deliverDueEmailRemindersForBot, { serviceToken: 'service-token' }],
  'spending insight delivery': [runDueSpendingInsightDelivery, {}]
} as const;

function handlerOf(job: unknown) {
  return (job as { _handler: Handler })._handler;
}

function touchedCtx() {
  const touched = () => Promise.reject(new Error('The job touched data'));
  return { runQuery: vi.fn(touched), runMutation: vi.fn(touched), runAction: vi.fn(touched) };
}

function stubConfiguredEnv() {
  vi.stubEnv('BOT_SERVICE_TOKEN', 'service-token');
  vi.stubEnv('BOT_GATEWAY_ORIGIN', 'https://bot.example.com');
  vi.stubEnv('SCHEDULE_MEMBERS', '[]');
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe.each(Object.entries(jobs))('%s', (_name, [job, args]) => {
  it('does nothing, and records no send attempt, while scheduled messages are paused', async () => {
    stubConfiguredEnv();
    vi.stubEnv('SCHEDULED_TELEGRAM_MESSAGES', '');
    const ctx = touchedCtx();

    await expect(handlerOf(job)(ctx, args)).resolves.toMatchObject({ processed: 0, sent: 0 });

    expect(ctx.runQuery).not.toHaveBeenCalled();
    expect(ctx.runMutation).not.toHaveBeenCalled();
    expect(ctx.runAction).not.toHaveBeenCalled();
  });

  it('runs again once the setting is on', async () => {
    stubConfiguredEnv();
    vi.stubEnv('SCHEDULED_TELEGRAM_MESSAGES', 'on');
    vi.spyOn(console, 'info').mockImplementation(() => {});

    await expect(handlerOf(job)(touchedCtx(), args)).rejects.toThrow('The job touched data');
  });
});
