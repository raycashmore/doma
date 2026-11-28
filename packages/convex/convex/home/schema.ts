import { defineTable } from 'convex/server';
import { v } from 'convex/values';

export const manualNotesTable = defineTable({
  title: v.string(),
  detail: v.optional(v.string()),
  dueDate: v.optional(v.string()),
  authorUserId: v.string(),
  createdAt: v.number(),
  updatedAt: v.number()
}).index('by_updated_at', ['updatedAt']);

/** Notices posted by trusted callers through `POST /api/notices`. One row per `source` + `dedupeKey`. */
export const webhookNoticesTable = defineTable({
  source: v.string(),
  dedupeKey: v.string(),
  title: v.string(),
  body: v.optional(v.string()),
  eventDate: v.optional(v.string()),
  expiresAt: v.number(),
  createdAt: v.number(),
  updatedAt: v.number()
})
  .index('by_source_and_dedupe_key', ['source', 'dedupeKey'])
  .index('by_source_and_expires_at', ['source', 'expiresAt'])
  .index('by_expires_at', ['expiresAt']);

export const boardSourceKind = v.union(
  v.literal('today'),
  v.literal('meals'),
  v.literal('forwardedEmail'),
  v.literal('monthlySpendingInsight'),
  v.literal('manualNote'),
  v.literal('webhookNotice')
);

export const boardArchivesTable = defineTable({
  occurrenceId: v.string(),
  sourceKind: boardSourceKind,
  archivedByUserId: v.string(),
  archivedAt: v.number()
}).index('by_occurrence_id', ['occurrenceId']);
