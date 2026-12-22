import { v } from 'convex/values';

import { internal } from '../_generated/api';
import type { Id } from '../_generated/dataModel';
import { httpAction, internalMutation, internalQuery, type MutationCtx, type QueryCtx } from '../_generated/server';
import { isCalendarDate, shiftCalendarDate, zonedCalendarDateTimeMs } from '../calendarDate';
import {
  errorResponse,
  type FieldError,
  isAuthorizedBearerRequest,
  jsonResponse,
  readJsonBody,
  readTextField
} from '../webhookRequest';
import { plainNoticeText } from './noticeText';

// `POST /api/notices`: trusted callers post a notice to the household noticeboard. The route only
// writes; it never returns board data. See RAY-316 and docs/notice-webhook.md.

// Room for a 4,000-character body even when a client escapes every character as `\uXXXX`.
export const MAX_REQUEST_BYTES = 32 * 1024;
export const MAX_ACTIVE_NOTICES_PER_SOURCE = 20;
const DEFAULT_LIFETIME_MS = 7 * 24 * 60 * 60 * 1_000;

const textLimits = {
  source: { required: true, max: 40 },
  dedupeKey: { required: true, max: 120 },
  title: { required: true, max: 80 },
  body: { required: false, max: 4_000 }
} satisfies Record<string, { required: boolean; max: number }>;

const isoTimestamp = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/u;

export type WebhookNoticeInput = {
  source: string;
  dedupeKey: string;
  title: string;
  body?: string;
  eventDate?: string;
  /** Milliseconds since 1970. */
  expiresAt?: number;
};

type ParseResult = { ok: true; notice: WebhookNoticeInput } | { ok: false; errors: FieldError[] };

/** Validates a decoded JSON body. Unknown fields are ignored. */
export function parseWebhookNotice(payload: unknown): ParseResult {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return { ok: false, errors: [{ field: 'request', message: 'Body must be a JSON object' }] };
  }
  const fields = payload as Record<string, unknown>;
  const errors: FieldError[] = [];

  const text = (field: keyof typeof textLimits) => readTextField(fields, field, textLimits[field], errors);

  const source = text('source');
  const dedupeKey = text('dedupeKey');
  const title = text('title');
  const body = text('body');

  let eventDate: string | undefined;
  if (fields.eventDate !== undefined && fields.eventDate !== null) {
    if (typeof fields.eventDate === 'string' && isCalendarDate(fields.eventDate)) eventDate = fields.eventDate;
    else errors.push({ field: 'eventDate', message: 'eventDate must be a real date as YYYY-MM-DD' });
  }

  let expiresAt: number | undefined;
  if (fields.expiresAt !== undefined && fields.expiresAt !== null) {
    const match = typeof fields.expiresAt === 'string' ? isoTimestamp.exec(fields.expiresAt) : null;
    const parsed = match ? Date.parse(fields.expiresAt as string) : Number.NaN;
    if (match && isCalendarDate(match[1]!) && Number.isFinite(parsed)) expiresAt = parsed;
    else errors.push({ field: 'expiresAt', message: 'expiresAt must be an ISO timestamp with a time zone' });
  }

  if (errors.length > 0 || !source || !dedupeKey || !title) return { ok: false, errors };
  return {
    ok: true,
    notice: {
      source,
      dedupeKey,
      title,
      ...(body ? { body } : {}),
      ...(eventDate ? { eventDate } : {}),
      ...(expiresAt !== undefined ? { expiresAt } : {})
    }
  };
}

/** Without `expiresAt`: the end of the day after `eventDate`, or 7 days after this post. */
export function defaultExpiresAt(eventDate: string | undefined, nowMs: number, timeZone: string) {
  return eventDate
    ? zonedCalendarDateTimeMs(shiftCalendarDate(eventDate, 2), 0, 0, timeZone)
    : nowMs + DEFAULT_LIFETIME_MS;
}

export type UpsertWebhookNoticeResult =
  { status: 'created' | 'updated'; id: Id<'webhookNotices'> } | { status: 'limited' };

type UpsertCtx = Pick<MutationCtx, 'db' | 'scheduler'>;

export async function upsertWebhookNoticeHandler(
  ctx: UpsertCtx,
  args: WebhookNoticeInput,
  options: { timeZone: string } = { timeZone: process.env.SCHEDULE_TZ ?? 'Australia/Sydney' }
): Promise<UpsertWebhookNoticeResult> {
  const now = Date.now();
  const content = {
    title: args.title,
    body: args.body,
    eventDate: args.eventDate,
    expiresAt: args.expiresAt ?? defaultExpiresAt(args.eventDate, now, options.timeZone),
    updatedAt: now
  };

  const existing = await ctx.db
    .query('webhookNotices')
    .withIndex('by_source_and_dedupe_key', (q) => q.eq('source', args.source).eq('dedupeKey', args.dedupeKey))
    .unique();
  // A new notice, or an expired one coming back, counts against the source's active cap.
  const becomesActive = content.expiresAt > now && (!existing || existing.expiresAt <= now);
  if (becomesActive) {
    const active = await ctx.db
      .query('webhookNotices')
      .withIndex('by_source_and_expires_at', (q) => q.eq('source', args.source).gt('expiresAt', now))
      .take(MAX_ACTIVE_NOTICES_PER_SOURCE);
    if (active.length >= MAX_ACTIVE_NOTICES_PER_SOURCE) return { status: 'limited' };
  }

  if (existing) {
    // Patching a field to `undefined` removes it, so a repost without `body` clears the old one.
    await ctx.db.patch(existing._id, content);
    return { status: 'updated', id: existing._id };
  }

  const id = await ctx.db.insert('webhookNotices', {
    source: args.source,
    dedupeKey: args.dedupeKey,
    ...content,
    createdAt: now
  });
  // Only a new notice that is still current alerts devices. Updates never do, including one that
  // revives an expired notice: a caller creates a new notice to alert again.
  if (content.expiresAt > now) {
    await ctx.scheduler.runAfter(0, internal.push.noticeAlert.send, { noticeId: id });
  }
  return { status: 'created', id };
}

export async function noticeForAlertHandler(
  ctx: Pick<QueryCtx, 'db'>,
  { noticeId }: { noticeId: Id<'webhookNotices'> },
  now: number
) {
  const notice = await ctx.db.get(noticeId);
  if (!notice || notice.expiresAt <= now) return null;
  return {
    title: notice.title,
    ...(notice.body ? { body: plainNoticeText(notice.body) } : {}),
    expiresAt: notice.expiresAt
  };
}

/** What an alert shows, or null once the notice is gone or has expired. */
export const noticeForAlert = internalQuery({
  args: { noticeId: v.id('webhookNotices') },
  returns: v.union(v.object({ title: v.string(), body: v.optional(v.string()), expiresAt: v.number() }), v.null()),
  handler: (ctx, args) => noticeForAlertHandler(ctx, args, Date.now())
});

export const upsertWebhookNotice = internalMutation({
  args: {
    source: v.string(),
    dedupeKey: v.string(),
    title: v.string(),
    body: v.optional(v.string()),
    eventDate: v.optional(v.string()),
    expiresAt: v.optional(v.number())
  },
  handler: (ctx, args) => upsertWebhookNoticeHandler(ctx, args)
});

type NoticeRequestDeps = {
  secret: string | undefined;
  upsert: (notice: WebhookNoticeInput) => Promise<UpsertWebhookNoticeResult>;
};

export async function handleNoticeRequest(request: Request, deps: NoticeRequestDeps) {
  if (!(await isAuthorizedBearerRequest(request, deps.secret))) return new Response(null, { status: 401 });

  const body = await readJsonBody(request, MAX_REQUEST_BYTES);
  if (!body.ok) return body.response;

  const parsed = parseWebhookNotice(body.payload);
  if (!parsed.ok) return errorResponse(400, parsed.errors);

  let result: UpsertWebhookNoticeResult;
  try {
    result = await deps.upsert(parsed.notice);
  } catch (error) {
    // Only the error's name: messages can echo the notice's text, such as an argument validation error.
    console.error('Notice webhook failed', error instanceof Error ? error.name : 'unknown error');
    return jsonResponse(500, { error: 'Something went wrong' });
  }

  if (result.status === 'limited') {
    return errorResponse(429, [
      { field: 'source', message: `This source already has ${MAX_ACTIVE_NOTICES_PER_SOURCE} active notices` }
    ]);
  }
  return jsonResponse(result.status === 'created' ? 201 : 200, {
    id: result.id,
    dedupeKey: parsed.notice.dedupeKey,
    status: result.status
  });
}

export const postNotice = httpAction((ctx, request) =>
  handleNoticeRequest(request, {
    secret: process.env.NOTICE_WEBHOOK_SECRET,
    upsert: (notice) => ctx.runMutation(internal.home.webhookNotices.upsertWebhookNotice, notice)
  })
);
