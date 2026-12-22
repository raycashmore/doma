import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  handleNoticeRequest,
  MAX_ACTIVE_NOTICES_PER_SOURCE,
  noticeForAlertHandler,
  upsertWebhookNoticeHandler,
  type UpsertWebhookNoticeResult,
  type WebhookNoticeInput
} from './webhookNotices';

afterEach(() => vi.restoreAllMocks());

const secret = 'test-only-notice-secret';
const validNotice = {
  source: 'Example Agent',
  dedupeKey: 'school-2026-12-10-assembly',
  title: 'Be seated by 11:15 for the assembly',
  body: 'Award at the school hall, 11:30am.',
  eventDate: '2026-12-10'
};

function post(body: unknown, headers: Record<string, string> = { Authorization: `Bearer ${secret}` }) {
  return new Request('https://example.convex.site/api/notices', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

function deps(result: UpsertWebhookNoticeResult = { status: 'created', id: 'notice_1' as never }) {
  return {
    secret,
    upsert: vi.fn<(notice: WebhookNoticeInput) => Promise<UpsertWebhookNoticeResult>>(async () => result)
  };
}

describe('POST /api/notices', () => {
  it.each([
    ['no token', {}],
    ['a wrong token', { Authorization: 'Bearer not-the-secret' }],
    ['a non-bearer scheme', { Authorization: `Basic ${secret}` }]
  ])('rejects %s with an empty 401 and writes nothing', async (_label, headers) => {
    const handler = deps();
    const response = await handleNoticeRequest(post(validNotice, headers), handler);

    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
    expect(handler.upsert).not.toHaveBeenCalled();
  });

  it('rejects every token when the secret is not set', async () => {
    const handler = { ...deps(), secret: undefined };
    const response = await handleNoticeRequest(post(validNotice, { Authorization: 'Bearer undefined' }), handler);

    expect(response.status).toBe(401);
    expect(handler.upsert).not.toHaveBeenCalled();
  });

  it('creates a notice and answers with its id and key only', async () => {
    const handler = deps();
    const response = await handleNoticeRequest(post({ ...validNotice, extra: 'ignored' }), handler);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: 'notice_1', dedupeKey: validNotice.dedupeKey, status: 'created' });
    expect(handler.upsert).toHaveBeenCalledWith(validNotice);
  });

  it('answers 200 when the same key updated an existing notice', async () => {
    const response = await handleNoticeRequest(post(validNotice), deps({ status: 'updated', id: 'notice_1' as never }));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'updated' });
  });

  it('trims text and parses expiresAt with its offset', async () => {
    const handler = deps();
    await handleNoticeRequest(
      post({
        source: ' Example Agent ',
        dedupeKey: 'k',
        title: ' Pack lunch ',
        expiresAt: '2026-12-11T00:00:00+11:00'
      }),
      handler
    );

    expect(handler.upsert).toHaveBeenCalledWith({
      source: 'Example Agent',
      dedupeKey: 'k',
      title: 'Pack lunch',
      expiresAt: Date.parse('2026-12-10T13:00:00.000Z')
    });
  });

  it.each([
    ['source', { source: undefined }],
    ['source', { source: 'x'.repeat(41) }],
    ['dedupeKey', { dedupeKey: '   ' }],
    ['dedupeKey', { dedupeKey: 'x'.repeat(121) }],
    ['title', { title: 'x'.repeat(81) }],
    ['title', { title: 42 }],
    ['body', { body: 'x'.repeat(4_001) }],
    ['eventDate', { eventDate: '2026-02-30' }],
    ['eventDate', { eventDate: '10/12/2026' }],
    ['expiresAt', { expiresAt: '2026-02-30T00:00:00Z' }],
    ['expiresAt', { expiresAt: '2026-12-11' }],
    ['expiresAt', { expiresAt: 1_800_000_000_000 }]
  ])('rejects an invalid %s with a 400 naming it', async (field, overrides) => {
    const handler = deps();
    const response = await handleNoticeRequest(post({ ...validNotice, ...overrides }), handler);

    expect(response.status).toBe(400);
    expect((await response.json()) as unknown).toEqual({ errors: [expect.objectContaining({ field })] });
    expect(handler.upsert).not.toHaveBeenCalled();
  });

  it.each([
    ['malformed JSON', '{"title":'],
    ['a JSON array', '[]']
  ])('rejects %s with a 400', async (_label, body) => {
    const response = await handleNoticeRequest(post(body), deps());

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ errors: [expect.objectContaining({ field: 'request' })] });
  });

  it('accepts a 4,000-character body, room for a short list of options with links', async () => {
    const handler = deps();
    const response = await handleNoticeRequest(post({ ...validNotice, body: 'x'.repeat(4_000) }), handler);

    expect(response.status).toBe(201);
  });

  it('rejects a body over 32 KB with a 413', async () => {
    const handler = deps();
    const response = await handleNoticeRequest(post({ ...validNotice, padding: 'x'.repeat(32 * 1024) }), handler);

    expect(response.status).toBe(413);
    expect(handler.upsert).not.toHaveBeenCalled();
  });

  it('answers 429 when the source already has the most active notices', async () => {
    const response = await handleNoticeRequest(post(validNotice), deps({ status: 'limited' }));

    expect(response.status).toBe(429);
  });

  it('answers a generic 500 and logs no notice content when the write fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const handler = {
      secret,
      upsert: vi.fn(async () => {
        throw new Error(`Write failed for ${validNotice.title}`);
      })
    };
    const response = await handleNoticeRequest(post(validNotice), handler);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Something went wrong' });
    expect(JSON.stringify(log.mock.calls)).not.toContain(validNotice.title);
  });
});

type Row = Record<string, unknown> & { _id: string; source: string; dedupeKey: string; expiresAt: number };

function createUpsertCtx(rows: Row[] = []) {
  const patched: { id: string; patch: Record<string, unknown> }[] = [];
  const inserted: Record<string, unknown>[] = [];
  const scheduled: unknown[] = [];
  return {
    patched,
    inserted,
    scheduled,
    ctx: {
      scheduler: {
        runAfter: async (delayMs: number, _ref: unknown, args: unknown) => {
          expect(delayMs).toBe(0);
          scheduled.push(args);
        }
      },
      db: {
        query: () => ({
          withIndex: (
            index: string,
            apply: (q: {
              eq: (field: string, value: string) => unknown;
              gt: (field: string, value: number) => unknown;
            }) => unknown
          ) => {
            const equals: Record<string, string> = {};
            let after = Number.NEGATIVE_INFINITY;
            const builder = {
              eq: (field: string, value: string) => {
                equals[field] = value;
                return builder;
              },
              gt: (_field: string, value: number) => {
                after = value;
                return builder;
              }
            };
            apply(builder);
            const matches = rows.filter(
              (row) => Object.entries(equals).every(([field, value]) => row[field] === value) && row.expiresAt > after
            );
            return {
              unique: async () => {
                expect(index).toBe('by_source_and_dedupe_key');
                return matches[0] ?? null;
              },
              take: async (count: number) => {
                expect(index).toBe('by_source_and_expires_at');
                return matches.slice(0, count);
              }
            };
          }
        }),
        patch: async (id: string, patch: Record<string, unknown>) => {
          patched.push({ id, patch });
        },
        insert: async (_table: string, row: Record<string, unknown>) => {
          inserted.push(row);
          return 'notice_new';
        }
      }
    }
  };
}

const now = Date.parse('2026-12-01T00:00:00.000Z');
const options = { timeZone: 'Australia/Sydney' };

function row(id: string, overrides: Partial<Row> = {}): Row {
  return { _id: id, source: 'Example Agent', dedupeKey: `key-${id}`, expiresAt: now + 60_000, ...overrides };
}

describe('upsertWebhookNoticeHandler', () => {
  it('creates a notice that expires at the end of the day after its event in the household time zone', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const { ctx, inserted } = createUpsertCtx();

    await expect(upsertWebhookNoticeHandler(ctx as never, validNotice, options)).resolves.toEqual({
      status: 'created',
      id: 'notice_new'
    });
    expect(inserted).toEqual([
      {
        ...validNotice,
        expiresAt: Date.parse('2026-12-11T13:00:00.000Z'),
        createdAt: now,
        updatedAt: now
      }
    ]);
  });

  it('expires an undated notice 7 days after it was posted', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const { ctx, inserted } = createUpsertCtx();

    await upsertWebhookNoticeHandler(
      ctx as never,
      { source: 'Example Agent', dedupeKey: 'k', title: 'Pack lunch' },
      options
    );

    expect(inserted[0]).toMatchObject({ expiresAt: now + 7 * 24 * 60 * 60 * 1_000 });
  });

  it('updates the notice with the same source and key in place, clearing fields left out', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const existing = row('notice_1', { dedupeKey: validNotice.dedupeKey, body: 'Old body' });
    const { ctx, patched, inserted } = createUpsertCtx([existing]);
    const expiresAt = now - 1;

    await expect(
      upsertWebhookNoticeHandler(
        ctx as never,
        { source: validNotice.source, dedupeKey: validNotice.dedupeKey, title: 'New title', expiresAt },
        options
      )
    ).resolves.toEqual({ status: 'updated', id: 'notice_1' });
    expect(patched).toEqual([
      {
        id: 'notice_1',
        patch: { title: 'New title', body: undefined, eventDate: undefined, expiresAt, updatedAt: now }
      }
    ]);
    expect(inserted).toEqual([]);
  });

  it('treats the same key from another source as a new notice', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const { ctx, inserted } = createUpsertCtx([
      row('other', { source: 'Other Agent', dedupeKey: validNotice.dedupeKey })
    ]);

    await expect(upsertWebhookNoticeHandler(ctx as never, validNotice, options)).resolves.toMatchObject({
      status: 'created'
    });
    expect(inserted).toHaveLength(1);
  });

  it('refuses a new notice once the source has the most active ones, but still allows updates', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const active = Array.from({ length: MAX_ACTIVE_NOTICES_PER_SOURCE }, (_, index) => row(`notice_${index}`));
    const { ctx, inserted } = createUpsertCtx([...active, row('expired', { expiresAt: now })]);

    await expect(upsertWebhookNoticeHandler(ctx as never, validNotice, options)).resolves.toEqual({
      status: 'limited'
    });
    await expect(
      upsertWebhookNoticeHandler(ctx as never, { ...validNotice, dedupeKey: 'key-notice_0' }, options)
    ).resolves.toMatchObject({ status: 'updated' });
    expect(inserted).toEqual([]);
  });

  it('refuses to bring back an expired notice once the source has the most active ones', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const active = Array.from({ length: MAX_ACTIVE_NOTICES_PER_SOURCE }, (_, index) => row(`notice_${index}`));
    const { ctx, patched } = createUpsertCtx([...active, row('expired', { expiresAt: now })]);

    await expect(
      upsertWebhookNoticeHandler(ctx as never, { ...validNotice, dedupeKey: 'key-expired' }, options)
    ).resolves.toEqual({ status: 'limited' });
    await expect(
      upsertWebhookNoticeHandler(
        ctx as never,
        { ...validNotice, dedupeKey: 'key-expired', expiresAt: now - 1 },
        options
      )
    ).resolves.toMatchObject({ status: 'updated' });
    expect(patched).toHaveLength(1);
  });

  it('allows a new notice when older ones from the source have expired', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const expired = Array.from({ length: MAX_ACTIVE_NOTICES_PER_SOURCE }, (_, index) =>
      row(`old_${index}`, { expiresAt: now })
    );
    const { ctx } = createUpsertCtx(expired);

    await expect(upsertWebhookNoticeHandler(ctx as never, validNotice, options)).resolves.toMatchObject({
      status: 'created'
    });
  });

  it('alerts devices once about a new notice, and not about later updates', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const created = createUpsertCtx();
    await upsertWebhookNoticeHandler(created.ctx as never, validNotice, options);
    expect(created.scheduled).toEqual([{ noticeId: 'notice_new' }]);

    const updated = createUpsertCtx([row('notice_1', { dedupeKey: validNotice.dedupeKey })]);
    await upsertWebhookNoticeHandler(updated.ctx as never, validNotice, options);
    expect(updated.scheduled).toEqual([]);
  });

  it.each([
    ['a notice created already expired', []],
    ['an expired notice brought back', [row('notice_1', { dedupeKey: validNotice.dedupeKey, expiresAt: now - 1 })]]
  ])('sends no alert for %s', async (label, rows) => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const { ctx, scheduled } = createUpsertCtx(rows);
    const expiresAt = label === 'a notice created already expired' ? now : now + 60_000;

    await upsertWebhookNoticeHandler(ctx as never, { ...validNotice, expiresAt }, options);

    expect(scheduled).toEqual([]);
  });
});

describe('noticeForAlertHandler', () => {
  const stored = { title: 'Pack lunch', body: 'Needed tomorrow.', expiresAt: now + 1 };
  const read = (notice: typeof stored | null) =>
    noticeForAlertHandler({ db: { get: async () => notice } } as never, { noticeId: 'notice_1' as never }, now);

  it('reads a current notice for its alert', async () => {
    await expect(read(stored)).resolves.toEqual(stored);
  });

  it('alerts with plain text, never Markdown', async () => {
    await expect(
      read({ ...stored, body: '**My pick:** [Stay A — $216](https://example.com/rooms/1)' })
    ).resolves.toEqual({ ...stored, body: 'My pick: Stay A — $216' });
  });

  it.each([
    ['a notice that has gone', null],
    ['a notice that has just expired', { ...stored, expiresAt: now }]
  ])('has nothing to alert about for %s', async (_label, notice) => {
    await expect(read(notice)).resolves.toBeNull();
  });
});
