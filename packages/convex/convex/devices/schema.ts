import { defineTable } from 'convex/server';
import { v } from 'convex/values';

/** Apple's two push services. A token works only on the one that matches how the app was signed. */
export const apnsEnvironment = v.union(v.literal('sandbox'), v.literal('production'));

/**
 * One device login: a device that signed in with Clerk once and now swaps its own secret for
 * short-lived Convex tokens. Holds only a hash of the secret, so a copy of the table cannot sign in.
 */
export const devicesTable = defineTable({
  userId: v.string(),
  label: v.string(),
  tokenHash: v.string(),
  createdAt: v.number(),
  lastUsedAt: v.number(),
  // Where Apple delivers this device's notice alerts. On the login's own row, so whatever ends the
  // login also stops its alerts.
  push: v.optional(v.object({ token: v.string(), environment: apnsEnvironment }))
})
  .index('by_token_hash', ['tokenHash'])
  .index('by_last_used_at', ['lastUsedAt'])
  .index('by_push_token', ['push.token']);
