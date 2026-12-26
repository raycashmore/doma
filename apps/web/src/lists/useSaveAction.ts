import { useState } from 'react';

import { describeError } from './describeError';

type SaveState = { pendingCount: number; failures: Array<string> };

export type SaveAction = ReturnType<typeof useSaveAction>;

/**
 * Runs saves and keeps what went wrong for the screen. A new save replaces earlier failures, except
 * that saves running at the same time each keep theirs. `run` resolves to whether the save succeeded.
 */
export function useSaveAction() {
  const [{ pendingCount, failures }, setState] = useState<SaveState>({ pendingCount: 0, failures: [] });

  async function run(save: () => Promise<unknown>, failureMessage: string) {
    setState((current) => ({
      pendingCount: current.pendingCount + 1,
      failures: current.pendingCount ? current.failures : []
    }));
    const failure = await save().then(
      () => null,
      (reason: unknown) => describeError(reason, failureMessage)
    );
    setState((current) => ({
      pendingCount: current.pendingCount - 1,
      failures: failure ? [...new Set([...current.failures, failure])] : current.failures
    }));
    return failure === null;
  }

  function clearError() {
    setState((current) => ({ ...current, failures: [] }));
  }

  return { error: failures.join(' ') || null, isPending: pendingCount > 0, run, clearError };
}
