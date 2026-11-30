import { describe, expect, it, vi } from 'vitest';

const cronMocks = vi.hoisted(() => ({
  daily: vi.fn(),
  interval: vi.fn(),
  morningBriefingDelivery: Symbol('morningBriefingDelivery'),
  morningBriefingScheduleReconciliation: Symbol('morningBriefingScheduleReconciliation'),
  calendarSync: Symbol('calendarSync'),
  emailTriage: Symbol('emailTriage'),
  emailNoticeDelivery: Symbol('emailNoticeDelivery'),
  scheduleReminderDelivery: Symbol('scheduleReminderDelivery'),
  spendingInsightSweep: Symbol('spendingInsightSweep'),
  spendingInsightDelivery: Symbol('spendingInsightDelivery'),
  mealAgentCleanup: Symbol('mealAgentCleanup'),
  emailAgentCleanup: Symbol('emailAgentCleanup'),
  emailRetentionCleanup: Symbol('emailRetentionCleanup'),
  deviceLoginCleanup: Symbol('deviceLoginCleanup')
}));

vi.mock('convex/server', () => ({
  cronJobs: () => ({
    daily: cronMocks.daily,
    interval: cronMocks.interval
  })
}));

vi.mock('./_generated/api', () => ({
  internal: {
    briefing: {
      deliveryRunner: {
        runDueMorningBriefingDelivery: cronMocks.morningBriefingDelivery
      },
      deliveryScheduleStore: {
        reconcileMorningBriefingDeliverySchedule: cronMocks.morningBriefingScheduleReconciliation
      }
    },
    email: {
      triage: {
        runDueForwardedEmailTriage: cronMocks.emailTriage
      },
      deliveryRunner: {
        runDueEmailReminderDelivery: cronMocks.emailNoticeDelivery
      },
      agentCleanup: { deleteExpiredRuns: cronMocks.emailAgentCleanup },
      retentionCleanup: { clearExpiredContent: cronMocks.emailRetentionCleanup }
    },
    schedule: {
      sync: { runOnTimer: cronMocks.calendarSync },
      reminderRunner: {
        runDueScheduleReminders: cronMocks.scheduleReminderDelivery
      }
    },
    insights: {
      generation: {
        runDueSpendingInsightSweep: cronMocks.spendingInsightSweep
      },
      deliveryRunner: {
        runDueSpendingInsightDelivery: cronMocks.spendingInsightDelivery
      }
    },
    meals: { agentCleanup: { deleteExpiredRuns: cronMocks.mealAgentCleanup } },
    devices: { login: { deleteInactiveDevices: cronMocks.deviceLoginCleanup } }
  }
}));

describe('Convex cron registration', () => {
  it('registers proactive notification delivery without restoring event-level schedule reminders', async () => {
    await import('./crons');

    expect(cronMocks.interval).toHaveBeenCalledTimes(7);
    expect(cronMocks.daily).toHaveBeenCalledTimes(3);
    expect(cronMocks.interval).toHaveBeenCalledWith(
      'morning briefing delivery schedule reconciliation',
      { hours: 24 },
      cronMocks.morningBriefingScheduleReconciliation
    );
    expect(cronMocks.daily).toHaveBeenCalledWith(
      'weekly meal agent trace cleanup',
      { hourUTC: 15, minuteUTC: 0 },
      cronMocks.mealAgentCleanup
    );
    expect(cronMocks.interval).toHaveBeenCalledWith('calendar sync', { minutes: 30 }, cronMocks.calendarSync);
    expect(cronMocks.interval).toHaveBeenCalledWith('forwarded email triage', { minutes: 15 }, cronMocks.emailTriage);
    expect(cronMocks.interval).toHaveBeenCalledWith(
      'monthly spending insight sweep',
      { hours: 12 },
      cronMocks.spendingInsightSweep
    );
    expect(cronMocks.interval).toHaveBeenCalledWith(
      'monthly spending insight delivery',
      { hours: 1 },
      cronMocks.spendingInsightDelivery
    );
    expect(cronMocks.interval).toHaveBeenCalledWith(
      'email triage agent trace cleanup',
      { hours: 1 },
      cronMocks.emailAgentCleanup
    );
    expect(cronMocks.daily).toHaveBeenCalledWith(
      'forwarded email retention cleanup',
      { hourUTC: 15, minuteUTC: 30 },
      cronMocks.emailRetentionCleanup
    );
    expect(cronMocks.daily).toHaveBeenCalledWith(
      'inactive device login cleanup',
      { hourUTC: 16, minuteUTC: 0 },
      cronMocks.deviceLoginCleanup
    );
    expect(cronMocks.interval).toHaveBeenCalledWith(
      'forwarded email reminder delivery',
      { minutes: 15 },
      cronMocks.emailNoticeDelivery
    );
  });
});
