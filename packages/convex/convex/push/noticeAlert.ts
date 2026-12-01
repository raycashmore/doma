'use node';

import { v } from 'convex/values';

import { internal } from '../_generated/api';
import type { Id } from '../_generated/dataModel';
import { internalAction } from '../_generated/server';
import { checkClerkUser, type ClerkUserStatus } from '../devices/model';
import { webhookNoticeBoardId } from '../home/boardRules';
import {
  type ApnsCredentials,
  apnsOrigins,
  type ApnsPush,
  type ApnsResult,
  isDeadToken,
  noticePayload,
  openApnsConnection,
  providerToken,
  readApnsCredentials
} from './apns';

type Environment = keyof typeof apnsOrigins;

type Recipient = { deviceId: Id<'devices'>; userId: string; token: string; environment: Environment };

type Connection = { send: (push: ApnsPush) => Promise<ApnsResult>; close: () => void };

export type NoticeAlertDeps = {
  credentials: ApnsCredentials | null;
  readNotice: () => Promise<{ title: string; body?: string; expiresAt: number } | null>;
  listRecipients: () => Promise<Recipient[]>;
  checkUser: (userId: string) => Promise<ClerkUserStatus>;
  forgetToken: (deviceId: Id<'devices'>, token: string) => Promise<unknown>;
  connect: (environment: Environment, credentials: ApnsCredentials) => Connection;
};

/**
 * Alerts every registered device about one new notice. A failed send is not retried: the notice is on
 * the board either way. Logs hold counts and Apple's reason codes only.
 */
export async function deliverNoticeAlert(noticeId: string, deps: NoticeAlertDeps) {
  const { credentials } = deps;
  if (!credentials) {
    console.info('Notice alert skipped: push is not set up');
    return;
  }
  const [notice, recipients] = await Promise.all([deps.readNotice(), deps.listRecipients()]);
  if (!notice || recipients.length === 0) return;
  // Signed here first, so a bad key does not read as every connection failing. The error is dropped:
  // it may quote the key.
  try {
    providerToken(credentials, Date.now());
  } catch {
    console.error('Notice alert failed: APNS_PRIVATE_KEY cannot sign');
    return;
  }

  // A device that never swaps its secret again keeps its row, so ask here too: a deleted or banned
  // account must not receive household notices. The row is left for the swap to delete. As in the
  // swap, a Clerk outage blocks nobody, and a missing or rejected Clerk key stops the send.
  const userIds = [...new Set(recipients.map((recipient) => recipient.userId))];
  const gone = new Set(
    (await Promise.all(userIds.map(async (userId) => ({ userId, status: await deps.checkUser(userId) }))))
      .filter(({ status }) => status === 'gone')
      .map(({ userId }) => userId)
  );

  const payload = noticePayload(notice, webhookNoticeBoardId(noticeId));
  const connections = new Map<Environment, Connection>();
  const connectionFor = (environment: Environment) => {
    const open = connections.get(environment) ?? deps.connect(environment, credentials);
    connections.set(environment, open);
    return open;
  };

  let sent = 0;
  const failures: string[] = [];
  try {
    await Promise.all(
      recipients.map(async ({ deviceId, userId, token, environment }) => {
        if (gone.has(userId)) return;
        const result = await connectionFor(environment).send({
          deviceToken: token,
          payload,
          expiresAt: notice.expiresAt
        });
        if (result.status === 200) {
          sent += 1;
          return;
        }
        failures.push(`${result.status} ${result.reason ?? 'Unknown'}`);
        if (isDeadToken(result)) await deps.forgetToken(deviceId, token);
      })
    );
  } finally {
    for (const connection of connections.values()) connection.close();
  }
  console.info(
    `Notice alert: ${sent} sent, ${failures.length} failed${failures.length ? ` (${failures.join(', ')})` : ''}`
  );
}

export const send = internalAction({
  args: { noticeId: v.id('webhookNotices') },
  returns: v.null(),
  handler: async (ctx, { noticeId }) => {
    await deliverNoticeAlert(noticeId, {
      credentials: readApnsCredentials(process.env),
      readNotice: () => ctx.runQuery(internal.home.webhookNotices.noticeForAlert, { noticeId }),
      listRecipients: () => ctx.runQuery(internal.devices.push.listRecipients, {}),
      checkUser: (userId) => checkClerkUser(userId, process.env.CLERK_SECRET_KEY),
      forgetToken: (deviceId, token) => ctx.runMutation(internal.devices.push.forgetToken, { deviceId, token }),
      connect: (environment, credentials) => openApnsConnection(apnsOrigins[environment], credentials)
    });
    return null;
  }
});
