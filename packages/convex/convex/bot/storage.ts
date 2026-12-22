import { v } from 'convex/values';

import { internal } from '../_generated/api';
import type { QueryCtx } from '../_generated/server';
import { internalMutation, mutation, query } from '../_generated/server';
import { channelLink, notificationAttempt, pairingToken, provider } from './schema';

const serviceToken = v.string();
const attemptRetentionMs = 30 * 24 * 60 * 60 * 1000;

function authorize(token: string) {
  const expected = process.env.BOT_SERVICE_TOKEN;
  if (!expected || token !== expected) throw new Error('Unauthorized');
}

function byUser(ctx: QueryCtx, clerkUserId: string, channel: 'telegram') {
  return ctx.db
    .query('botChannelLinks')
    .withIndex('by_record_clerkUserId_and_provider', (q) =>
      q.eq('record.clerkUserId', clerkUserId).eq('record.provider', channel)
    )
    .unique();
}

function byProviderUser(ctx: QueryCtx, channel: 'telegram', providerUserId: string) {
  return ctx.db
    .query('botChannelLinks')
    .withIndex('by_record_provider_and_status_and_providerUserId', (q) =>
      q.eq('record.provider', channel).eq('record.status', 'active').eq('record.providerUserId', providerUserId)
    )
    .unique();
}

export const savePairingToken = mutation({
  args: { serviceToken, record: pairingToken },
  returns: v.null(),
  handler: async (ctx, args) => {
    authorize(args.serviceToken);
    const id = await ctx.db.insert('botPairingTokens', { record: args.record });
    await ctx.scheduler.runAt(args.record.expiresAt, internal.bot.storage.expirePairingToken, { id });
    return null;
  }
});

export const consumePairingToken = mutation({
  args: { serviceToken, tokenHash: v.string(), now: v.number() },
  returns: v.union(pairingToken, v.null()),
  handler: async (ctx, args) => {
    authorize(args.serviceToken);
    const row = await ctx.db
      .query('botPairingTokens')
      .withIndex('by_record_tokenHash', (q) => q.eq('record.tokenHash', args.tokenHash))
      .unique();
    if (!row) return null;
    await ctx.db.delete(row._id);
    return row.record.expiresAt > Math.max(args.now, Date.now()) ? row.record : null;
  }
});

export const expirePairingToken = internalMutation({
  args: { id: v.id('botPairingTokens') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    if (await ctx.db.get(id)) await ctx.db.delete(id);
    return null;
  }
});

export const upsertChannelLink = mutation({
  args: { serviceToken, record: channelLink },
  returns: v.null(),
  handler: async (ctx, { serviceToken: token, record }) => {
    authorize(token);
    const existing = await byUser(ctx, record.clerkUserId, record.provider);
    if (record.status === 'active') {
      const previousOwner = await byProviderUser(ctx, record.provider, record.providerUserId);
      if (previousOwner && previousOwner._id !== existing?._id) await ctx.db.delete(previousOwner._id);
    }
    if (existing) await ctx.db.replace(existing._id, { record });
    else await ctx.db.insert('botChannelLinks', { record });
    return null;
  }
});

export const revokeChannelLink = mutation({
  args: { serviceToken, clerkUserId: v.string(), provider, now: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    authorize(args.serviceToken);
    const existing = await byUser(ctx, args.clerkUserId, args.provider);
    if (existing) {
      await ctx.db.patch(existing._id, {
        record: { ...existing.record, status: 'revoked', updatedAt: args.now }
      });
    }
    return null;
  }
});

export const getActiveChannelLinkForUser = query({
  args: { serviceToken, clerkUserId: v.string(), provider },
  returns: v.union(channelLink, v.null()),
  handler: async (ctx, args) => {
    authorize(args.serviceToken);
    const row = await byUser(ctx, args.clerkUserId, args.provider);
    return row?.record.status === 'active' ? row.record : null;
  }
});

export const getActiveChannelLinkByProviderUser = query({
  args: { serviceToken, provider, providerUserId: v.string() },
  returns: v.union(channelLink, v.null()),
  handler: async (ctx, args) => {
    authorize(args.serviceToken);
    return (await byProviderUser(ctx, args.provider, args.providerUserId))?.record ?? null;
  }
});

export const countActiveTelegramLinksForMigration = query({
  args: { serviceToken },
  returns: v.number(),
  handler: async (ctx, args) => {
    authorize(args.serviceToken);
    const rows = await ctx.db
      .query('botChannelLinks')
      .withIndex('by_record_provider_and_status_and_providerUserId', (q) =>
        q.eq('record.provider', 'telegram').eq('record.status', 'active')
      )
      .take(1001);
    return rows.length;
  }
});

export const saveNotificationAttempt = mutation({
  args: { serviceToken, record: notificationAttempt },
  returns: v.null(),
  handler: async (ctx, { serviceToken: token, record }) => {
    authorize(token);
    const existing = await ctx.db
      .query('botNotificationAttempts')
      .withIndex('by_record_id', (q) => q.eq('record.id', record.id))
      .unique();
    if (existing) return null;
    const id = await ctx.db.insert('botNotificationAttempts', { record });
    await ctx.scheduler.runAfter(attemptRetentionMs, internal.bot.storage.expireNotificationAttempt, { id });
    return null;
  }
});

export const expireNotificationAttempt = internalMutation({
  args: { id: v.id('botNotificationAttempts') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    if (await ctx.db.get(id)) await ctx.db.delete(id);
    return null;
  }
});
