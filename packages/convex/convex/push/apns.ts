'use node';

// Apple's push service (APNs) accepts only HTTP/2, which `fetch` here does not speak. Everything
// that knows the protocol lives in this file.

import { sign } from 'node:crypto';
import { connect } from 'node:http2';

export const apnsOrigins = {
  sandbox: 'https://api.sandbox.push.apple.com',
  production: 'https://api.push.apple.com'
} as const;

/** APNs refuses a larger alert payload. */
export const maxPayloadBytes = 4096;
/** APNs refuses a provider token over an hour old, and one replaced more than every 20 minutes. */
const providerTokenReuseMs = 50 * 60 * 1000;
const requestTimeoutMs = 10_000;

export type ApnsCredentials = { privateKey: string; keyId: string; teamId: string; topic: string };

/** Null until all four settings exist, which is how a deployment without push stays quiet. */
export function readApnsCredentials(env: Record<string, string | undefined>): ApnsCredentials | null {
  const { APNS_PRIVATE_KEY: privateKey, APNS_KEY_ID: keyId, APNS_TEAM_ID: teamId, APNS_TOPIC: topic } = env;
  return privateKey && keyId && teamId && topic ? { privateKey, keyId, teamId, topic } : null;
}

// Kept for as long as the Node process lives. A fresh process signs a new one.
let cachedProviderToken: { jwt: string; signer: string; issuedAt: number } | undefined;

export function providerToken({ privateKey, keyId, teamId }: ApnsCredentials, now: number) {
  const signer = `${teamId}.${keyId}`;
  if (cachedProviderToken?.signer === signer && now - cachedProviderToken.issuedAt < providerTokenReuseMs) {
    return cachedProviderToken.jwt;
  }
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = `${encode({ alg: 'ES256', kid: keyId })}.${encode({ iss: teamId, iat: Math.floor(now / 1000) })}`;
  const signature = sign('sha256', Buffer.from(input), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  const jwt = `${input}.${signature.toString('base64url')}`;
  cachedProviderToken = { jwt, signer, issuedAt: now };
  return jwt;
}

/** The alert's JSON, with a long body cut short until it fits. */
export function noticePayload(notice: { title: string; body?: string }, boardItemId: string) {
  const build = (body: string | undefined) =>
    JSON.stringify({
      aps: { alert: { title: notice.title, ...(body ? { body } : {}) }, sound: 'default' },
      boardItemId
    });
  let payload = build(notice.body);
  // By code point, so a cut never splits a character.
  let characters = Array.from(notice.body ?? '');
  while (Buffer.byteLength(payload) > maxPayloadBytes && characters.length > 0) {
    characters = characters.slice(0, Math.floor(characters.length * 0.9));
    payload = build(`${characters.join('')}…`);
  }
  return payload;
}

/** `reason` is Apple's own code, such as `BadDeviceToken`. It never holds a token or notice text. */
export type ApnsResult = { status: number; reason?: string };

export type ApnsPush = { deviceToken: string; payload: string; expiresAt: number };

export function openApnsConnection(origin: string, credentials: ApnsCredentials, timeoutMs = requestTimeoutMs) {
  const session = connect(origin);
  // Each request reports its own failure. Without a listener a session error ends the process.
  session.on('error', () => {});

  return {
    send({ deviceToken, payload, expiresAt }: ApnsPush) {
      return new Promise<ApnsResult>((resolve) => {
        const failed = () => resolve({ status: 0, reason: 'ConnectionError' });
        try {
          const request = session.request({
            ':method': 'POST',
            ':path': `/3/device/${deviceToken}`,
            authorization: `bearer ${providerToken(credentials, Date.now())}`,
            'apns-topic': credentials.topic,
            'apns-push-type': 'alert',
            'apns-priority': '10',
            // Apple stops trying once the notice would have left the board.
            'apns-expiration': String(Math.floor(expiresAt / 1000))
          });
          let status = 0;
          let body = '';
          request.setEncoding('utf8');
          request.setTimeout(timeoutMs, () => {
            request.close();
            failed();
          });
          request.on('response', (headers) => (status = Number(headers[':status'])));
          request.on('data', (chunk: string) => (body += chunk));
          request.on('error', failed);
          request.on('close', () => {
            if (!status) return failed();
            resolve({ status, ...(status === 200 ? {} : { reason: readReason(body) }) });
          });
          request.end(payload);
        } catch {
          failed();
        }
      });
    },
    close() {
      session.close();
    }
  };
}

function readReason(body: string) {
  try {
    const { reason } = JSON.parse(body) as { reason?: unknown };
    return typeof reason === 'string' ? reason : 'Unknown';
  } catch {
    return 'Unknown';
  }
}

/** Apple's two ways of saying this token will never work again. */
export function isDeadToken({ status, reason }: ApnsResult) {
  return status === 410 || (status === 400 && reason === 'BadDeviceToken');
}
