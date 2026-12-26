import { useState } from 'react';

import { describeError } from './describeError';

type Failure = { failureMessage: string; text: string; source: string };
type SaveState = { pendingCount: number; failures: Array<Failure> };

export type SaveAction = ReturnType<typeof useSaveAction>;

/**
 * Runs saves and keeps what went wrong for the screen. A new save replaces earlier failures, except
 * that saves running at the same time each keep theirs until they are tried again. `source` names what
 * the saves belong to, and is shown with a failure that arrives after it has changed. `run` resolves to
 * whether the save succeeded.
 */
export function useSaveAction(source = '') {
  const [{ pendingCount, failures }, setState] = useState<SaveState>({ pendingCount: 0, failures: [] });

  async function run(save: () => Promise<unknown>, failureMessage: string) {
    const isOther = (failure: Failure) => failure.failureMessage !== failureMessage;
    setState((current) => ({
      pendingCount: current.pendingCount + 1,
      failures: current.pendingCount ? current.failures.filter(isOther) : []
    }));
    const text = await save().then(
      () => null,
      (reason: unknown) => describeError(reason, failureMessage)
    );
    setState((current) => ({
      pendingCount: current.pendingCount - 1,
      failures: text ? [...current.failures.filter(isOther), { failureMessage, text, source }] : current.failures
    }));
    return text === null;
  }

  function clearError() {
    setState((current) => ({ ...current, failures: [] }));
  }

  const messages = failures.map((failure) =>
    failure.source === source ? failure.text : `${failure.source}: ${failure.text}`
  );
  return { error: [...new Set(messages)].join(' ') || null, isPending: pendingCount > 0, run, clearError };
}
