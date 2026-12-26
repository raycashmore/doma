import { use } from 'react';

import { TextDraftsContext } from './textDraftsContext';

/**
 * Text that saves when its field loses focus. Until it is edited it follows the saved text, so another
 * person's change shows. A rejected save keeps what was typed, even after the field has closed.
 */
export function useTextDraft(field: string, saved: string, save: (text: string) => Promise<boolean>) {
  const context = use(TextDraftsContext);
  if (!context) throw new Error('useTextDraft needs a TextDraftsContext');
  const [drafts, setDrafts] = context;
  const draft = drafts[field];

  function setText(text: string) {
    setDrafts((current) => ({ ...current, [field]: text }));
  }

  function reset() {
    setDrafts((current) => ({ ...current, [field]: undefined }));
  }

  async function commit() {
    if (draft === undefined) return;
    if (draft !== saved && !(await save(draft))) return;
    // Typing again while this saves starts a newer draft, which stays.
    setDrafts((current) => (current[field] === draft ? { ...current, [field]: undefined } : current));
  }

  return { text: draft ?? saved, isUnsaved: draft !== undefined && draft !== saved, setText, reset, commit };
}
