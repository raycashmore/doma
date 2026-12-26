import { afterEach, describe, expect, it, vi } from 'vitest';

import type { MutationCtx } from '../_generated/server';
import { createFakeDb, type FakeRow } from './testHelpers';
import {
  addWebhookListItemsHandler,
  type AddWebhookListItemsResult,
  handleListItemsRequest,
  MAX_ITEMS_PER_REQUEST,
  type WebhookListItemsInput
} from './webhook';

afterEach(() => vi.restoreAllMocks());

const secret = 'test-only-lists-secret';
const validRequest = {
  source: 'Example Agent',
  dedupeKey: 'groceries-2026-12-15',
  items: [{ text: 'Milk' }, { text: 'Bread', note: 'Wholemeal' }]
};

function post(body: unknown, headers: Record<string, string> = { Authorization: `Bearer ${secret}` }) {
  return new Request('https://example.convex.site/api/lists/items', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

function deps(
  result: AddWebhookListItemsResult = { status: 'created', added: 2, listCreated: false, fellBackToInbox: false }
) {
  return {
    secret,
    add: vi.fn<(input: WebhookListItemsInput) => Promise<AddWebhookListItemsResult>>(async () => result)
  };
}

describe('POST /api/lists/items', () => {
  it.each([
    ['no token', {}],
    ['a wrong token', { Authorization: 'Bearer not-the-secret' }],
    ['a non-bearer scheme', { Authorization: `Basic ${secret}` }]
  ])('rejects %s with an empty 401 and writes nothing', async (_label, headers) => {
    const handler = deps();
    const response = await handleListItemsRequest(post(validRequest, headers), handler);

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
    expect(handler.add).not.toHaveBeenCalled();
  });

  it('rejects every token when the secret is not set', async () => {
    const handler = { ...deps(), secret: undefined };
    const response = await handleListItemsRequest(post(validRequest, { Authorization: 'Bearer undefined' }), handler);

    expect(response.status).toBe(401);
    expect(handler.add).not.toHaveBeenCalled();
  });

  it('adds trimmed items to the Groceries list by default and returns no list data', async () => {
    const handler = deps();
    const response = await handleListItemsRequest(
      post({ ...validRequest, items: [{ text: ' Milk ', note: '  ' }], extra: 'ignored' }),
      handler
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      dedupeKey: validRequest.dedupeKey,
      status: 'created',
      added: 2,
      listCreated: false,
      fellBackToInbox: false
    });
    expect(handler.add).toHaveBeenCalledWith({
      source: 'Example Agent',
      dedupeKey: validRequest.dedupeKey,
      target: { kind: 'groceries' },
      items: [{ text: 'Milk' }]
    });
  });

  it.each([
    ['groceries', { kind: 'groceries' }],
    ['Inbox', { kind: 'inbox' }],
    [' Hardware store ', { kind: 'named', name: 'Hardware store', create: false }]
  ])('reads target %j', async (target, expected) => {
    const handler = deps();
    await handleListItemsRequest(post({ ...validRequest, target }), handler);

    expect(handler.add).toHaveBeenCalledWith(expect.objectContaining({ target: expected }));
  });

  it.each([
    ['with items', validRequest.items],
    ['with no items', undefined]
  ])('asks for a new list %s when createList is true', async (_label, items) => {
    const handler = deps();
    await handleListItemsRequest(
      post({ ...validRequest, target: 'Camping checklist', createList: true, items }),
      handler
    );

    expect(handler.add).toHaveBeenCalledWith(
      expect.objectContaining({
        target: { kind: 'named', name: 'Camping checklist', create: true },
        items: items ?? []
      })
    );
  });

  it('answers 200 and adds nothing new for a repeated source and key', async () => {
    const response = await handleListItemsRequest(post(validRequest), deps({ status: 'duplicate' }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ dedupeKey: validRequest.dedupeKey, status: 'duplicate' });
  });

  it('answers 409 naming target when the list cannot be worked out', async () => {
    const response = await handleListItemsRequest(
      post(validRequest),
      deps({ status: 'unresolved', message: 'Name a list instead.' })
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ errors: [{ field: 'target', message: 'Name a list instead.' }] });
  });

  it.each([
    ['source', { source: undefined }],
    ['source', { source: 'x'.repeat(41) }],
    ['dedupeKey', { dedupeKey: '   ' }],
    ['target', { target: 42 }],
    ['target', { target: 'x'.repeat(81) }],
    ['target', { createList: true }],
    ['target', { createList: true, target: 'Inbox' }],
    ['createList', { createList: 'yes', target: 'Camping checklist' }],
    ['items', { items: [] }],
    ['items', { items: 'Milk' }],
    ['items', { items: Array.from({ length: MAX_ITEMS_PER_REQUEST + 1 }, () => ({ text: 'Milk' })) }],
    ['items[1].text', { items: [{ text: 'Milk' }, { note: 'No text' }] }],
    ['items[0].text', { items: [{ text: 'x'.repeat(201) }] }],
    ['items[0].note', { items: [{ text: 'Milk', note: 7 }] }],
    ['items[0]', { items: ['Milk'] }]
  ])('rejects an invalid %s with a 400 naming it', async (field, overrides) => {
    const handler = deps();
    const response = await handleListItemsRequest(post({ ...validRequest, ...overrides }), handler);

    expect(response.status).toBe(400);
    expect((await response.json()) as unknown).toEqual({ errors: [expect.objectContaining({ field })] });
    expect(handler.add).not.toHaveBeenCalled();
  });

  it.each([
    ['malformed JSON', '{"items":'],
    ['a JSON array', '[]']
  ])('rejects %s with a 400', async (_label, body) => {
    const response = await handleListItemsRequest(post(body), deps());

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ errors: [expect.objectContaining({ field: 'request' })] });
  });

  it('rejects a body over 16 KB with a 413', async () => {
    const handler = deps();
    const response = await handleListItemsRequest(post({ ...validRequest, padding: 'x'.repeat(16 * 1024) }), handler);

    expect(response.status).toBe(413);
    expect(handler.add).not.toHaveBeenCalled();
  });

  it('answers a generic 500 and logs no item text when the write fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const handler = {
      secret,
      add: vi.fn(async () => {
        throw new Error('Write failed for Milk');
      })
    };
    const response = await handleListItemsRequest(post(validRequest), handler);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Something went wrong' });
    expect(JSON.stringify(log.mock.calls)).not.toContain('Milk');
  });
});

function list(publicId: string, name: string, visibility: 'shared' | 'personal', createdByUserId = 'user_a'): FakeRow {
  return { _id: `row_${publicId}`, publicId, name, slug: publicId, visibility, createdByUserId };
}

const shoppingList = list('list_shopping', 'Shopping list', 'shared');
const groceries = list('list_groceries', 'Groceries', 'shared');
const inbox = list('list_inbox', 'Inbox', 'shared');
const personalGroceries = list('list_mine', 'My groceries', 'personal');
const hardware = list('list_hardware', 'Hardware store', 'shared');

function choice(table: string, userId: string, listRow: FakeRow): FakeRow {
  return { _id: `${table}_${userId}`, userId, listId: listRow._id };
}

function createCtx(seed: { lists?: FakeRow[]; groceriesListDefaults?: FakeRow[]; listDefaults?: FakeRow[] } = {}) {
  const { db, tables } = createFakeDb({
    lists: seed.lists ?? [shoppingList],
    listItems: [{ _id: 'existing', listId: shoppingList._id, title: 'Eggs', sortOrder: 4, createdAt: 1, updatedAt: 1 }],
    groceriesListDefaults: seed.groceriesListDefaults ?? [],
    listDefaults: seed.listDefaults ?? [],
    listWebhookDeliveries: []
  });
  const scheduled: unknown[] = [];
  const scheduler = {
    runAfter: async (_delay: number, _ref: unknown, args: unknown) => {
      scheduled.push(args);
    }
  };
  return { ctx: { db, scheduler } as unknown as Pick<MutationCtx, 'db' | 'scheduler'>, tables, scheduled };
}

const input = (overrides: Partial<WebhookListItemsInput> = {}): WebhookListItemsInput => ({
  source: 'Example Agent',
  dedupeKey: 'key-1',
  target: { kind: 'groceries' },
  items: [{ text: 'Milk' }, { text: 'Bread', note: 'Wholemeal' }],
  ...overrides
});

const itemsOn = (tables: Record<string, FakeRow[]>, listRow: FakeRow) =>
  tables.listItems!.filter((item) => item.listId === listRow._id).map(({ title, notes }) => ({ title, notes }));

describe('addWebhookListItemsHandler', () => {
  it('appends the items after the shared Shopping list when nobody chose a Groceries list', async () => {
    const { ctx, tables, scheduled } = createCtx();

    await expect(addWebhookListItemsHandler(ctx, input())).resolves.toEqual({
      status: 'created',
      added: 2,
      listCreated: false,
      fellBackToInbox: false
    });
    const added = tables.listItems!.filter((item) => item._id !== 'existing');
    expect(added.map(({ title, notes, sortOrder }) => ({ title, notes, sortOrder }))).toEqual([
      { title: 'Milk', notes: undefined, sortOrder: 2 },
      { title: 'Bread', notes: 'Wholemeal', sortOrder: 3 }
    ]);
    // Categorisation for the new items, then the widget refresh.
    expect(scheduled).toEqual([{ listId: shoppingList._id, itemIds: added.map((item) => item._id) }, {}]);
  });

  it('uses the Groceries list the household chose, ignoring personal choices', async () => {
    const { ctx, tables } = createCtx({
      lists: [shoppingList, groceries, personalGroceries],
      groceriesListDefaults: [
        choice('groceries', 'user_a', groceries),
        choice('groceries', 'user_b', groceries),
        choice('groceries', 'user_c', personalGroceries)
      ]
    });

    await addWebhookListItemsHandler(ctx, input());

    expect(itemsOn(tables, groceries)).toHaveLength(2);
    expect(itemsOn(tables, personalGroceries)).toEqual([]);
  });

  it('refuses when household members chose different Groceries lists', async () => {
    const { ctx, tables } = createCtx({
      lists: [shoppingList, groceries],
      groceriesListDefaults: [choice('groceries', 'user_a', groceries), choice('groceries', 'user_b', shoppingList)]
    });

    await expect(addWebhookListItemsHandler(ctx, input())).resolves.toMatchObject({ status: 'unresolved' });
    expect(tables.listItems).toHaveLength(1);
    expect(tables.listWebhookDeliveries).toEqual([]);
  });

  it('treats a choice whose list is gone as the shared Shopping list, as the app does', async () => {
    const gone = list('list_gone', 'Old groceries', 'shared');
    const agreeing = createCtx({
      lists: [shoppingList],
      groceriesListDefaults: [choice('groceries', 'user_a', gone), choice('groceries', 'user_b', shoppingList)]
    });
    await addWebhookListItemsHandler(agreeing.ctx, input());
    expect(itemsOn(agreeing.tables, shoppingList)).toHaveLength(3);

    const differing = createCtx({
      lists: [shoppingList, groceries],
      groceriesListDefaults: [choice('groceries', 'user_a', gone), choice('groceries', 'user_b', groceries)]
    });
    await expect(addWebhookListItemsHandler(differing.ctx, input())).resolves.toMatchObject({ status: 'unresolved' });
  });

  it('adds to the shared list named Inbox when nobody chose a shared default list', async () => {
    const { ctx, tables } = createCtx({ lists: [shoppingList, inbox] });

    await addWebhookListItemsHandler(ctx, input({ target: { kind: 'inbox' } }));

    expect(itemsOn(tables, inbox)).toHaveLength(2);
  });

  it('adds to the shared Inbox the household chose', async () => {
    const { ctx, tables } = createCtx({
      lists: [shoppingList, inbox],
      listDefaults: [choice('inbox', 'user_a', inbox)]
    });

    await addWebhookListItemsHandler(ctx, input({ target: { kind: 'inbox' } }));

    expect(itemsOn(tables, inbox)).toHaveLength(2);
  });

  it('leaves out a default list that is gone, as the app does', async () => {
    const gone = list('list_gone', 'Old inbox', 'shared');
    const { ctx, tables } = createCtx({
      lists: [shoppingList, hardware],
      listDefaults: [choice('inbox', 'user_a', hardware), choice('inbox', 'user_b', gone)]
    });

    await addWebhookListItemsHandler(ctx, input({ target: { kind: 'inbox' } }));

    expect(itemsOn(tables, hardware)).toHaveLength(2);
  });

  it('never writes to a personal Inbox', async () => {
    const personalInbox = list('list_personal_inbox', 'Inbox', 'personal');
    const { ctx, tables } = createCtx({
      lists: [shoppingList, personalInbox],
      listDefaults: [choice('inbox', 'user_a', personalInbox)]
    });

    await expect(addWebhookListItemsHandler(ctx, input({ target: { kind: 'inbox' } }))).resolves.toMatchObject({
      status: 'unresolved'
    });
    expect(itemsOn(tables, personalInbox)).toEqual([]);
  });

  it('adds to a shared list named in any case', async () => {
    const { ctx, tables } = createCtx({ lists: [shoppingList, inbox, hardware] });

    await expect(
      addWebhookListItemsHandler(ctx, input({ target: { kind: 'named', name: 'hardware STORE', create: false } }))
    ).resolves.toMatchObject({ fellBackToInbox: false });
    expect(itemsOn(tables, hardware)).toHaveLength(2);
  });

  it('puts items for a name no shared list has in the Inbox, creating no list', async () => {
    const personalHardware = list('list_personal_hardware', 'Hardware store', 'personal');
    const { ctx, tables } = createCtx({ lists: [shoppingList, inbox, personalHardware] });

    await expect(
      addWebhookListItemsHandler(ctx, input({ target: { kind: 'named', name: 'Hardware store', create: false } }))
    ).resolves.toEqual({ status: 'created', added: 2, listCreated: false, fellBackToInbox: true });

    expect(tables.lists).toHaveLength(3);
    expect(itemsOn(tables, inbox)).toHaveLength(2);
    expect(itemsOn(tables, personalHardware)).toEqual([]);
  });

  it('creates a shared list when asked, even when a personal list has the name', async () => {
    const personalCamping = list('list_personal_camping', 'Camping checklist', 'personal');
    const { ctx, tables } = createCtx({ lists: [shoppingList, inbox, personalCamping] });

    await expect(
      addWebhookListItemsHandler(
        ctx,
        input({ target: { kind: 'named', name: 'Camping checklist', create: true }, items: [{ text: 'Matches' }] })
      )
    ).resolves.toEqual({ status: 'created', added: 1, listCreated: true, fellBackToInbox: false });

    const created = tables.lists!.at(-1)!;
    expect(created).toMatchObject({ name: 'Camping checklist', slug: 'camping-checklist', visibility: 'shared' });
    expect(itemsOn(tables, created)).toEqual([{ title: 'Matches', notes: undefined }]);
    expect(itemsOn(tables, personalCamping)).toEqual([]);
  });

  it('adds to the existing shared list when asked to create one with its name', async () => {
    const { ctx, tables } = createCtx({ lists: [shoppingList, inbox, hardware] });

    await expect(
      addWebhookListItemsHandler(ctx, input({ target: { kind: 'named', name: 'hardware store', create: true } }))
    ).resolves.toMatchObject({ listCreated: false, fellBackToInbox: false });
    expect(tables.lists).toHaveLength(3);
    expect(itemsOn(tables, hardware)).toHaveLength(2);
  });

  it('creates an empty shared list when asked for one without items', async () => {
    const { ctx, tables } = createCtx({ lists: [shoppingList, inbox] });

    await expect(
      addWebhookListItemsHandler(
        ctx,
        input({ target: { kind: 'named', name: 'Camping checklist', create: true }, items: [] })
      )
    ).resolves.toEqual({ status: 'created', added: 0, listCreated: true, fellBackToInbox: false });
    expect(tables.lists).toHaveLength(3);
  });

  it.each([
    ['', false],
    [', even when asked to create it', true]
  ])('puts items for a name more than one shared list has in the Inbox%s', async (_label, create) => {
    const { ctx, tables } = createCtx({
      lists: [inbox, hardware, list('list_hardware_2', 'Hardware Store', 'shared')]
    });

    await expect(
      addWebhookListItemsHandler(ctx, input({ target: { kind: 'named', name: 'Hardware store', create } }))
    ).resolves.toMatchObject({ fellBackToInbox: true });
    expect(tables.lists).toHaveLength(3);
    expect(itemsOn(tables, inbox)).toHaveLength(2);
  });

  it('refuses an unknown name when the household has no single shared Inbox', async () => {
    const { ctx, tables } = createCtx({ lists: [shoppingList] });

    await expect(
      addWebhookListItemsHandler(ctx, input({ target: { kind: 'named', name: 'Hardware store', create: false } }))
    ).resolves.toMatchObject({ status: 'unresolved' });
    expect(tables.lists).toHaveLength(1);
    expect(tables.listWebhookDeliveries).toEqual([]);
  });

  it('adds nothing for a repeated source and key, but the same key from another source is new', async () => {
    const { ctx, tables, scheduled } = createCtx();
    await addWebhookListItemsHandler(ctx, input());
    scheduled.length = 0;

    await expect(addWebhookListItemsHandler(ctx, input({ items: [{ text: 'Cheese' }] }))).resolves.toEqual({
      status: 'duplicate'
    });
    expect(tables.listItems).toHaveLength(3);
    expect(scheduled).toEqual([]);

    await addWebhookListItemsHandler(ctx, input({ source: 'Other Agent' }));
    expect(tables.listItems).toHaveLength(5);
  });

  it('lets a caller retry the same key after an unresolved target', async () => {
    const { ctx, tables } = createCtx({ lists: [hardware] });

    await expect(addWebhookListItemsHandler(ctx, input())).resolves.toMatchObject({ status: 'unresolved' });
    await expect(
      addWebhookListItemsHandler(ctx, input({ target: { kind: 'named', name: 'Hardware store', create: false } }))
    ).resolves.toMatchObject({ status: 'created' });
    expect(tables.listWebhookDeliveries).toHaveLength(1);
  });
});
