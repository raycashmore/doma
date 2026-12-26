/** A failure that already says what the person can do about it. */
export class ExplainedError extends Error {}

/**
 * Turns a failed save into something a person can act on. A deployed Convex backend hides the original
 * message, so anything unrecognised uses the caller's own words.
 */
export function describeError(error: unknown, fallback: string) {
  if (error instanceof ExplainedError) return error.message;
  const message = error instanceof Error ? error.message : '';
  if (message.includes('Not authenticated')) return 'Sign in to load and edit household lists.';
  if (message.includes('List unavailable')) return 'This list may have been deleted or is no longer visible to you.';
  if (message.includes('List item unavailable')) return 'This item is unavailable.';
  return fallback;
}
