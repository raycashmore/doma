import { generateKeyPairSync, verify } from 'node:crypto';
import { createServer, type Http2Server, type IncomingHttpHeaders, type ServerHttp2Session } from 'node:http2';
import type { AddressInfo } from 'node:net';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Id } from '../_generated/dataModel';
import { type ApnsCredentials, maxPayloadBytes, noticePayload, openApnsConnection, readApnsCredentials } from './apns';
import { deliverNoticeAlert, type NoticeAlertDeps } from './noticeAlert';

// A throwaway signing key made for each run.
const keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const credentials: ApnsCredentials = {
  privateKey: keys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  keyId: 'TESTKEY001',
  teamId: 'TESTTEAM01',
  topic: 'com.example.app'
};

type Received = { headers: IncomingHttpHeaders; body: string };

/** A fake APNs: answers each device token with the reply set for it, 200 otherwise. */
let server: Http2Server;
let origin: string;
let received: Received[];
let replies: Map<string, { status: number; reason: string } | 'silent'>;
const sessions = new Set<ServerHttp2Session>();

beforeEach(async () => {
  received = [];
  replies = new Map();
  server = createServer();
  server.on('session', (session) => sessions.add(session));
  server.on('stream', (stream, headers) => {
    let body = '';
    stream.setEncoding('utf8');
    stream.on('error', () => {});
    stream.on('data', (chunk: string) => (body += chunk));
    stream.on('end', () => {
      received.push({ headers, body });
      const reply = replies.get(String(headers[':path']).split('/').pop()!);
      if (reply === 'silent') return;
      stream.respond({ ':status': reply?.status ?? 200 });
      stream.end(reply ? JSON.stringify({ reason: reply.reason }) : undefined);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  vi.restoreAllMocks();
  for (const session of sessions) session.destroy();
  sessions.clear();
  await new Promise((resolve) => server.close(resolve));
});

const expiresAt = Date.parse('2026-12-11T00:00:00.000Z');
const notice = { title: 'Pack the sports bag', body: 'Needed tomorrow.', expiresAt };

const recipient = (name: string, userId = 'user_1') => ({
  deviceId: `device_${name}` as Id<'devices'>,
  userId,
  token: `token_${name}`,
  environment: 'sandbox' as const
});

function deps(overrides: Partial<NoticeAlertDeps> = {}) {
  const defaults = {
    credentials,
    readNotice: vi.fn(async () => notice),
    listRecipients: vi.fn(async () => [recipient('a'), recipient('b', 'user_2')]),
    checkUser: vi.fn<NoticeAlertDeps['checkUser']>(async () => 'active'),
    forgetToken: vi.fn<NoticeAlertDeps['forgetToken']>(async () => null),
    connect: vi.fn<NoticeAlertDeps['connect']>((_environment, c) => openApnsConnection(origin, c, 200))
  } satisfies NoticeAlertDeps;
  // Typed as the mocks, so a test can read the calls of the ones it did not replace.
  return { ...defaults, ...overrides } as typeof defaults;
}

const deliveredTokens = () => received.map((request) => String(request.headers[':path']).split('/').pop()).sort();

describe('alerting devices about a new notice', () => {
  it('sends every device the title and body in the form APNs expects', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});

    await deliverNoticeAlert('notice_1', deps());

    expect(deliveredTokens()).toEqual(['token_a', 'token_b']);
    const [first] = received;
    expect(first!.headers).toMatchObject({
      ':method': 'POST',
      'apns-topic': 'com.example.app',
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'apns-expiration': String(expiresAt / 1000)
    });
    expect(JSON.parse(first!.body)).toEqual({
      aps: { alert: { title: 'Pack the sports bag', body: 'Needed tomorrow.' }, sound: 'default' },
      boardItemId: 'webhookNotice:notice_1'
    });
    const [header, claims, signature] = String(first!.headers.authorization).replace('bearer ', '').split('.');
    expect(JSON.parse(Buffer.from(header!, 'base64url').toString())).toEqual({ alg: 'ES256', kid: 'TESTKEY001' });
    expect(JSON.parse(Buffer.from(claims!, 'base64url').toString())).toMatchObject({ iss: 'TESTTEAM01' });
    expect(
      verify(
        'sha256',
        Buffer.from(`${header}.${claims}`),
        { key: keys.publicKey, dsaEncoding: 'ieee-p1363' },
        Buffer.from(signature!, 'base64url')
      )
    ).toBe(true);
    // Apple refuses a provider that signs a new token for every request.
    expect(received[1]!.headers.authorization).toBe(first!.headers.authorization);
  });

  it('does nothing, not even a read, on a deployment without push settings', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const quiet = deps({ credentials: null });

    await deliverNoticeAlert('notice_1', quiet);

    expect(quiet.readNotice).not.toHaveBeenCalled();
    expect(quiet.listRecipients).not.toHaveBeenCalled();
    expect(received).toEqual([]);
  });

  it('sends nothing once the notice has gone', async () => {
    await deliverNoticeAlert('notice_1', deps({ readNotice: vi.fn(async () => null) }));

    expect(received).toEqual([]);
  });

  it('alerts no device of a removed account', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const delivery = deps({ checkUser: async (userId) => (userId === 'user_2' ? 'gone' : 'unknown') });

    await deliverNoticeAlert('notice_1', delivery);

    expect(deliveredTokens()).toEqual(['token_a']);
    expect(delivery.forgetToken).not.toHaveBeenCalled();
  });

  it('sends nothing when accounts cannot be checked at all', async () => {
    const delivery = deps({
      checkUser: async () => {
        throw new Error('CLERK_SECRET_KEY is missing');
      }
    });

    await expect(deliverNoticeAlert('notice_1', delivery)).rejects.toThrow('CLERK_SECRET_KEY');
    expect(received).toEqual([]);
  });

  it('names an unusable signing key without quoting it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    // A signer not used elsewhere, so no cached provider token covers for the key.
    const delivery = deps({ credentials: { ...credentials, keyId: 'TESTKEY002', privateKey: 'not-a-key' } });

    await deliverNoticeAlert('notice_1', delivery);

    expect(log.mock.calls).toEqual([['Notice alert failed: APNS_PRIVATE_KEY cannot sign']]);
    expect(delivery.connect).not.toHaveBeenCalled();
  });

  it.each([
    [410, 'Unregistered', true],
    [400, 'BadDeviceToken', true],
    [400, 'DeviceTokenNotForTopic', false],
    [403, 'InvalidProviderToken', false],
    [500, 'InternalServerError', false]
  ])('after %i %s, forgets the token: %s', async (status, reason, forgotten) => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    replies.set('token_a', { status, reason });
    const delivery = deps();

    await deliverNoticeAlert('notice_1', delivery);

    expect(deliveredTokens()).toEqual(['token_a', 'token_b']);
    expect(delivery.forgetToken.mock.calls).toEqual(forgotten ? [['device_a', 'token_a']] : []);
  });

  it('logs counts and reason codes, never tokens or notice text', async () => {
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    replies.set('token_a', 'silent');

    await deliverNoticeAlert('notice_1', deps());

    expect(log.mock.calls).toEqual([['Notice alert: 1 sent, 1 failed (0 ConnectionError)']]);
  });

  it('reports an unreachable service as a failed send', async () => {
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    const delivery = deps({ connect: (_environment, c) => openApnsConnection('http://127.0.0.1:1', c, 200) });

    await deliverNoticeAlert('notice_1', delivery);

    expect(log.mock.calls).toEqual([['Notice alert: 0 sent, 2 failed (0 ConnectionError, 0 ConnectionError)']]);
    expect(delivery.forgetToken).not.toHaveBeenCalled();
  });

  it('opens one connection for each Apple service in use', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const delivery = deps({
      listRecipients: vi.fn(async () => [
        recipient('a'),
        recipient('b'),
        { ...recipient('c'), environment: 'production' as const }
      ])
    });

    await deliverNoticeAlert('notice_1', delivery);

    expect(delivery.connect.mock.calls.map(([environment]) => environment).sort()).toEqual(['production', 'sandbox']);
  });
});

describe('APNs settings and payload', () => {
  it('counts push as set up only with all four settings', () => {
    const env = {
      APNS_PRIVATE_KEY: 'key',
      APNS_KEY_ID: 'id',
      APNS_TEAM_ID: 'team',
      APNS_TOPIC: 'topic'
    };
    expect(readApnsCredentials(env)).toEqual({ privateKey: 'key', keyId: 'id', teamId: 'team', topic: 'topic' });
    for (const name of Object.keys(env)) expect(readApnsCredentials({ ...env, [name]: undefined })).toBeNull();
  });

  it('cuts a long body to Apple’s size limit without splitting a character', () => {
    const payload = noticePayload({ title: 'Long notice', body: '📚'.repeat(1_500) }, 'webhookNotice:notice_1');

    expect(Buffer.byteLength(payload)).toBeLessThanOrEqual(maxPayloadBytes);
    expect((JSON.parse(payload) as { aps: { alert: { body: string } } }).aps.alert.body).toMatch(/^(📚)+…$/u);
  });

  it('leaves out an absent body', () => {
    expect(JSON.parse(noticePayload({ title: 'Bins tonight' }, 'id'))).toMatchObject({
      aps: { alert: { title: 'Bins tonight' } }
    });
    expect(noticePayload({ title: 'Bins tonight' }, 'id')).not.toContain('body');
  });
});
