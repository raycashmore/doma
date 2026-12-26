import { useState } from 'react';

/**
 * Text that saves when its field loses focus. Until it is edited it follows the saved text, so another
 * person's change shows. A rejected save keeps what was typed.
 */
export function useTextDraft(saved: string, save: (text: string) => Promise<boolean>) {
  const [draft, setDraft] = useState<string | null>(null);

  async function commit() {
    if (draft === null) return;
    // Typing again while this saves starts a newer draft, which stays.
    if (draft === saved || (await save(draft))) setDraft((current) => (current === draft ? null : current));
  }

  return { text: draft ?? saved, setText: setDraft, reset: () => setDraft(null), commit };
}
