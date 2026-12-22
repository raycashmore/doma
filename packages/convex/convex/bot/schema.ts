import { defineTable } from 'convex/server';
import { v } from 'convex/values';

export const provider = v.literal('telegram');

export const pairingToken = v.object({
  tokenHash: v.string(),
  clerkUserId: v.string(),
  expiresAt: v.number(),
  createdAt: v.number()
});

export const channelLink = v.object({
  clerkUserId: v.string(),
  provider,
  providerUserId: v.string(),
  providerChatId: v.string(),
  status: v.union(v.literal('active'), v.literal('revoked')),
  createdAt: v.number(),
  updatedAt: v.number(),
  displayLabel: v.optional(v.string())
});

export const notificationAttempt = v.object({
  id: v.string(),
  recipientUserId: v.string(),
  provider,
  topic: v.string(),
  status: v.union(v.literal('sent'), v.literal('failed'), v.literal('skipped')),
  providerErrorCode: v.optional(v.string()),
  createdAt: v.number()
});

export const botPairingTokens = defineTable({ record: pairingToken }).index('by_record_tokenHash', [
  'record.tokenHash'
]);

export const botChannelLinks = defineTable({ record: channelLink })
  .index('by_record_clerkUserId_and_provider', ['record.clerkUserId', 'record.provider'])
  .index('by_record_provider_and_status_and_providerUserId', [
    'record.provider',
    'record.status',
    'record.providerUserId'
  ]);

export const botNotificationAttempts = defineTable({ record: notificationAttempt }).index('by_record_id', [
  'record.id'
]);
