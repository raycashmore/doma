import { type Infer, v } from 'convex/values';

import type { Id } from '../_generated/dataModel';
import { internalMutation, internalQuery, mutation, type MutationCtx, type QueryCtx } from '../_generated/server';
import { isInactive } from './model';
import { apnsEnvironment } from './schema';

// A push token identifies a device to Apple. Like other device login material it never reaches a
// log or an error. See "Device login secrets" in docs/agents/privacy.md.

/** APNs tokens are hex. Apple does not fix their length. */
const pushTokenPattern = /^[0-9a-f]{64,200}$/;

type Registration = { deviceId: string; token: string; environment: Infer<typeof apnsEnvironment> };

export async function registerHandler(
  ctx: Pick<MutationCtx, 'auth' | 'db'>,
  { deviceId, token, environment }: Registration
) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error('Not authenticated');
  if (!pushTokenPattern.test(token)) throw new Error('Invalid push token');
  const id = ctx.db.normalizeId('devices', deviceId);
  const device = id && (await ctx.db.get(id));
  // As in `revoke`: another person's device is left alone, without saying whether it exists.
  if (!device || device.userId !== identity.subject) return;

  // One installation can leave older logins behind, which would each alert the same device.
  const holders = await ctx.db
    .query('devices')
    .withIndex('by_push_token', (q) => q.eq('push.token', token))
    .collect();
  for (const holder of holders) {
    if (holder._id !== device._id) await ctx.db.patch(holder._id, { push: undefined });
  }
  if (device.push?.token === token && device.push.environment === environment) return;
  await ctx.db.patch(device._id, { push: { token, environment } });
}

/** Sets where this device's alerts go. Accepts a Clerk or a device token. */
export const register = mutation({
  args: { deviceId: v.string(), token: v.string(), environment: apnsEnvironment },
  returns: v.null(),
  handler: async (ctx, args) => {
    await registerHandler(ctx, args);
    return null;
  }
});

export async function listRecipientsHandler(ctx: Pick<QueryCtx, 'db'>, now: number) {
  const devices = await ctx.db
    .query('devices')
    // Rows without a token sort before every string, so this reads only registered devices.
    .withIndex('by_push_token', (q) => q.gt('push.token', ''))
    .take(100);
  return devices.flatMap((device) =>
    device.push && !isInactive(device.lastUsedAt, now)
      ? [{ deviceId: device._id, userId: device.userId, ...device.push }]
      : []
  );
}

export const listRecipients = internalQuery({
  args: {},
  returns: v.array(
    v.object({ deviceId: v.id('devices'), userId: v.string(), token: v.string(), environment: apnsEnvironment })
  ),
  handler: (ctx) => listRecipientsHandler(ctx, Date.now())
});

export async function forgetTokenHandler(
  ctx: Pick<MutationCtx, 'db'>,
  { deviceId, token }: { deviceId: Id<'devices'>; token: string }
) {
  const device = await ctx.db.get(deviceId);
  // The device may have registered a newer token while Apple was refusing this one.
  if (device?.push?.token === token) await ctx.db.patch(deviceId, { push: undefined });
}

/** Drops a token Apple says no longer works. The device login stays. */
export const forgetToken = internalMutation({
  args: { deviceId: v.id('devices'), token: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await forgetTokenHandler(ctx, args);
    return null;
  }
});
