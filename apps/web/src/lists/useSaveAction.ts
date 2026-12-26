import { useState } from 'react';

import { describeError } from './describeError';

/** Runs a save and keeps its outcome for the screen. `run` resolves to whether the save succeeded. */
export function useSaveAction() {
  const [error, setError] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  async function run(save: () => Promise<unknown>, failureMessage: string) {
    setError(null);
    setPendingCount((count) => count + 1);
    const failure = await save().then(
      () => null,
      (reason: unknown) => describeError(reason, failureMessage)
    );
    setPendingCount((count) => count - 1);
    if (failure) setError(failure);
    return failure === null;
  }

  return { error, setError, isPending: pendingCount > 0, run };
}
