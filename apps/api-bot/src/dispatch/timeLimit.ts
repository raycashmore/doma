import type { CapabilityHandler } from './types.js';
import { CAPABILITY_FALLBACK_RESPONSE } from './types.js';

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Capabilities run inside the Telegram webhook, so a slow or failing one must
 * still answer. The log leaves out the message, which is private.
 */
export function withTimeLimit(
  name: string,
  handler: CapabilityHandler,
  timeoutMs = DEFAULT_TIMEOUT_MS
): CapabilityHandler {
  return async (request) => {
    let timeout: NodeJS.Timeout | undefined;
    const timedOut = new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => reject(new Error(`Timed out after ${timeoutMs}ms`)), timeoutMs);
    });

    try {
      return await Promise.race([handler(request), timedOut]);
    } catch (error) {
      console.warn('[api-bot.capability] Capability failed', {
        name,
        error: error instanceof Error ? error.message : String(error)
      });
      return CAPABILITY_FALLBACK_RESPONSE;
    } finally {
      clearTimeout(timeout);
    }
  };
}
