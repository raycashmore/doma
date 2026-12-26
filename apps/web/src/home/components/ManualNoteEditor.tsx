import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { NoteInput } from '../board';

import { Dialog } from '@/components/Dialog';

type ManualNoteEditorProps = {
  /** The note to change, or null to add one. */
  note: NoteInput | null;
  save: (input: NoteInput) => Promise<unknown>;
  onClose: () => void;
};

export function ManualNoteEditor({ note, save, onClose }: ManualNoteEditorProps) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [detail, setDetail] = useState(note?.detail ?? '');
  const [dueDate, setDueDate] = useState(note?.dueDate ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);
  const heading = note ? 'Edit note' : 'Add note';

  // Saving disables the fields, which drops focus.
  useEffect(() => {
    if (error) titleRef.current?.focus();
  }, [error]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    try {
      await save({ title, ...(detail ? { detail } : {}), ...(dueDate ? { dueDate } : {}) });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The note could not be saved. Try again.');
      setPending(false);
    }
  }

  return (
    <Dialog label={heading} className="home-dialog home-note-editor" locked={pending} onDismiss={onClose}>
      <header className="home-note-editor-header">
        <div>
          <p className="home-eyebrow">Shared household note</p>
          <h2>{heading}</h2>
        </div>
        <button
          type="button"
          className="home-icon-button"
          aria-label="Close note editor"
          disabled={pending}
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <form aria-label="Note details" className="home-note-editor-form" onSubmit={(event) => void submit(event)}>
        <label>
          <span>Title</span>
          <input
            ref={titleRef}
            data-initial-focus
            value={title}
            maxLength={80}
            disabled={pending}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label>
          <span>Details (optional)</span>
          <textarea
            value={detail}
            maxLength={1000}
            rows={4}
            disabled={pending}
            onChange={(event) => setDetail(event.target.value)}
          />
        </label>
        <label>
          <span>Due date (optional)</span>
          <input type="date" value={dueDate} disabled={pending} onChange={(event) => setDueDate(event.target.value)} />
        </label>

        {error ? (
          <p className="home-form-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="home-note-editor-actions">
          <button type="button" className="home-secondary-button" disabled={pending} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="home-primary-button" disabled={pending}>
            {pending ? 'Saving…' : note ? 'Save changes' : 'Add note'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
