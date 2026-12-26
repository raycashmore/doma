import { v } from 'convex/values';

import { internal } from '../_generated/api';
import type { Doc, Id } from '../_generated/dataModel';
import { httpAction, internalMutation, type MutationCtx } from '../_generated/server';
import {
  errorResponse,
  type FieldError,
  isAuthorizedBearerRequest,
  jsonResponse,
  readJsonBody,
  readTextField
} from '../webhookRequest';
import { scheduleListCategorisation } from './categorisation';
import { findSharedShoppingList, prependListItems } from './items';
import { createUniqueListPublicId, renameListFields } from './mutations';
import { enqueueWidgetInvalidation } from './widgetInvalidation';

// `POST /api/lists/items`: trusted callers add items to a shared list. A name no single shared list
// has falls back to the Inbox, unless the caller sets `createList` to ask for a new list. The route
// only writes; it never returns list data. See RAY-320 and docs/lists-webhook.md.

export const MAX_REQUEST_BYTES = 16 * 1024;
export const MAX_ITEMS_PER_REQUEST = 50;

const textLimits = {
  source: { required: true, max: 40 },
  dedupeKey: { required: true, max: 120 },
  target: { required: false, max: 80 },
  text: { required: true, max: 200 },
  note: { required: false, max: 1_000 }
} satisfies Record<string, { required: boolean; max: number }>;

export type WebhookListTarget =
  { kind: 'groceries' } | { kind: 'inbox' } | { kind: 'named'; name: string; create: boolean };
export type WebhookListItem = { text: string; note?: string };
export type WebhookListItemsInput = {
  source: string;
  dedupeKey: string;
  target: WebhookListTarget;
  items: WebhookListItem[];
};

type ParseResult = { ok: true; request: WebhookListItemsInput } | { ok: false; errors: FieldError[] };

function parseTarget(name: string | undefined, create: boolean): WebhookListTarget {
  if (!name) return { kind: 'groceries' };
  const keyword = name.toLowerCase();
  if (keyword === 'groceries' || keyword === 'inbox') return { kind: keyword };
  return { kind: 'named', name, create };
}

/** Validates a decoded JSON body. Unknown fields are ignored. */
export function parseWebhookListItems(payload: unknown): ParseResult {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return { ok: false, errors: [{ field: 'request', message: 'Body must be a JSON object' }] };
  }
  const fields = payload as Record<string, unknown>;
  const errors: FieldError[] = [];

  const source = readTextField(fields, 'source', textLimits.source, errors);
  const dedupeKey = readTextField(fields, 'dedupeKey', textLimits.dedupeKey, errors);
  const targetName = readTextField(fields, 'target', textLimits.target, errors);

  const createList = fields.createList === true;
  if (fields.createList !== undefined && typeof fields.createList !== 'boolean') {
    errors.push({ field: 'createList', message: 'createList must be true or false' });
  }
  const target = parseTarget(targetName, createList);
  if (createList && target.kind !== 'named' && !errors.some((error) => error.field === 'target')) {
    errors.push({ field: 'target', message: 'target must name the list to create, not groceries or inbox' });
  }

  const items: WebhookListItem[] = [];
  // A new list can start empty.
  const rawItems = createList ? (fields.items ?? []) : fields.items;
  if (!Array.isArray(rawItems) || (rawItems.length === 0 && !createList)) {
    errors.push({ field: 'items', message: 'items must be a non-empty array' });
  } else if (rawItems.length > MAX_ITEMS_PER_REQUEST) {
    errors.push({ field: 'items', message: `items must hold ${MAX_ITEMS_PER_REQUEST} or fewer` });
  } else {
    rawItems.forEach((raw, index) => {
      const path = `items[${index}]`;
      if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        errors.push({ field: path, message: 'Each item must be an object with text' });
        return;
      }
      const item = raw as Record<string, unknown>;
      const text = readTextField(item, 'text', textLimits.text, errors, `${path}.text`);
      const note = readTextField(item, 'note', textLimits.note, errors, `${path}.note`);
      if (text) items.push({ text, ...(note ? { note } : {}) });
    });
  }

  if (errors.length > 0 || !source || !dedupeKey) return { ok: false, errors };
  return { ok: true, request: { source, dedupeKey, target, items } };
}

type ReadCtx = Pick<MutationCtx, 'db'>;

async function sharedListsNamed(ctx: ReadCtx, name: string) {
  const wanted = name.toLowerCase();
  const sharedLists = await ctx.db
    .query('lists')
    .withIndex('by_visibility', (q) => q.eq('visibility', 'shared'))
    .collect();
  return sharedLists.filter((list) => list.name.trim().toLowerCase() === wanted);
}

/**
 * The shared list every household member's choice leads to, or null when the choices differ or
 * lead nowhere. A choice whose list is gone works as it does in the app: for Groceries it leads to
 * `fallback`, and for the default list it counts as no choice. A choice of a personal list is left
 * out: the webhook never writes there. With no choices left, the fallback stands in.
 */
async function householdChoice(
  ctx: ReadCtx,
  table: 'groceriesListDefaults' | 'listDefaults',
  fallback: Doc<'lists'> | null
) {
  // One row per person, so reading the whole table stays small.
  const rows = await ctx.db.query(table).collect();
  const leadsTo = new Map<Id<'lists'> | 'none', Doc<'lists'> | null>();
  for (const row of rows) {
    const list = await ctx.db.get(row.listId);
    if (list?.visibility === 'personal' || (!list && table === 'listDefaults')) continue;
    const effective = list ?? fallback;
    leadsTo.set(effective?._id ?? 'none', effective);
  }
  if (leadsTo.size === 0) return fallback;
  return leadsTo.size === 1 ? ([...leadsTo.values()][0] ?? null) : null;
}

type ResolvedTarget =
  { ok: true; listId: Id<'lists'>; listCreated: boolean; fellBackToInbox: boolean } | { ok: false; message: string };

async function householdInbox(ctx: ReadCtx) {
  const named = await sharedListsNamed(ctx, 'Inbox');
  return householdChoice(ctx, 'listDefaults', named.length === 1 ? (named[0] ?? null) : null);
}

async function createSharedList(ctx: ReadCtx, name: string, source: string) {
  const now = Date.now();
  return ctx.db.insert('lists', {
    publicId: await createUniqueListPublicId(ctx),
    visibility: 'shared',
    // Nobody signed in made this list. Shared lists never use the creator for access.
    createdByUserId: `webhook:${source}`,
    createdAt: now,
    updatedAt: now,
    ...renameListFields(name)
  });
}

/**
 * The shared list to write to. A name no shared list has makes a new list only when the caller
 * asked for one. Otherwise a name that no single shared list has falls back to the Inbox.
 */
async function resolveWebhookTarget(
  ctx: ReadCtx,
  { target, source }: Pick<WebhookListItemsInput, 'target' | 'source'>
): Promise<ResolvedTarget> {
  if (target.kind === 'groceries') {
    const list = await householdChoice(ctx, 'groceriesListDefaults', await findSharedShoppingList(ctx));
    return list
      ? { ok: true, listId: list._id, listCreated: false, fellBackToInbox: false }
      : { ok: false, message: 'The household has no single shared Groceries list. Name a list instead.' };
  }
  if (target.kind === 'named') {
    const matches = await sharedListsNamed(ctx, target.name);
    const [match] = matches;
    if (matches.length === 1 && match) {
      return { ok: true, listId: match._id, listCreated: false, fellBackToInbox: false };
    }
    if (matches.length === 0 && target.create) {
      const listId = await createSharedList(ctx, target.name, source);
      return { ok: true, listId, listCreated: true, fellBackToInbox: false };
    }
  }

  const inbox = await householdInbox(ctx);
  if (!inbox) {
    const message =
      target.kind === 'named'
        ? 'No single shared list has that name, and the household has no single shared Inbox to use instead.'
        : 'The household has no single shared Inbox. Name a list instead.';
    return { ok: false, message };
  }
  return { ok: true, listId: inbox._id, listCreated: false, fellBackToInbox: target.kind === 'named' };
}

export type AddWebhookListItemsResult =
  | { status: 'created'; added: number; listCreated: boolean; fellBackToInbox: boolean }
  | { status: 'duplicate' }
  | { status: 'unresolved'; message: string };

type AddCtx = Pick<MutationCtx, 'db' | 'scheduler'>;

/**
 * Adds the items to one shared list in a single transaction. A repeated source and key adds
 * nothing. An unresolved target records nothing, so the caller can retry the same key once it
 * names a list.
 */
export async function addWebhookListItemsHandler(
  ctx: AddCtx,
  args: WebhookListItemsInput
): Promise<AddWebhookListItemsResult> {
  const delivered = await ctx.db
    .query('listWebhookDeliveries')
    .withIndex('by_source_and_dedupe_key', (q) => q.eq('source', args.source).eq('dedupeKey', args.dedupeKey))
    .unique();
  if (delivered) return { status: 'duplicate' };

  const resolved = await resolveWebhookTarget(ctx, args);
  if (!resolved.ok) return { status: 'unresolved', message: resolved.message };

  const { listId, listCreated, fellBackToInbox } = resolved;
  const created = await prependListItems(
    ctx,
    listId,
    args.items.map((item) => ({ title: item.text, ...(item.note ? { notes: item.note } : {}) }))
  );
  await ctx.db.insert('listWebhookDeliveries', {
    source: args.source,
    dedupeKey: args.dedupeKey,
    createdAt: Date.now()
  });
  await scheduleListCategorisation(ctx, { listId, itemIds: created.map((item) => item._id) });
  await enqueueWidgetInvalidation(ctx);

  return { status: 'created', added: created.length, listCreated, fellBackToInbox };
}

const targetValidator = v.union(
  v.object({ kind: v.literal('groceries') }),
  v.object({ kind: v.literal('inbox') }),
  v.object({ kind: v.literal('named'), name: v.string(), create: v.boolean() })
);

export const addWebhookListItems = internalMutation({
  args: {
    source: v.string(),
    dedupeKey: v.string(),
    target: targetValidator,
    items: v.array(v.object({ text: v.string(), note: v.optional(v.string()) }))
  },
  handler: (ctx, args) => addWebhookListItemsHandler(ctx, args)
});

type ListItemsRequestDeps = {
  secret: string | undefined;
  add: (request: WebhookListItemsInput) => Promise<AddWebhookListItemsResult>;
};

export async function handleListItemsRequest(request: Request, deps: ListItemsRequestDeps) {
  if (!(await isAuthorizedBearerRequest(request, deps.secret))) return new Response(null, { status: 401 });

  const body = await readJsonBody(request, MAX_REQUEST_BYTES);
  if (!body.ok) return body.response;

  const parsed = parseWebhookListItems(body.payload);
  if (!parsed.ok) return errorResponse(400, parsed.errors);

  let result: AddWebhookListItemsResult;
  try {
    result = await deps.add(parsed.request);
  } catch (error) {
    // Only the error's name: messages can echo item text, such as an argument validation error.
    console.error('Lists webhook failed', error instanceof Error ? error.name : 'unknown error');
    return jsonResponse(500, { error: 'Something went wrong' });
  }

  const { dedupeKey } = parsed.request;
  if (result.status === 'unresolved') return errorResponse(409, [{ field: 'target', message: result.message }]);
  if (result.status === 'duplicate') return jsonResponse(200, { dedupeKey, status: 'duplicate' });
  return jsonResponse(201, {
    dedupeKey,
    status: 'created',
    added: result.added,
    listCreated: result.listCreated,
    fellBackToInbox: result.fellBackToInbox
  });
}

export const postListItems = httpAction((ctx, request) =>
  handleListItemsRequest(request, {
    secret: process.env.LISTS_WEBHOOK_SECRET,
    add: (input) => ctx.runMutation(internal.lists.webhook.addWebhookListItems, input)
  })
);
