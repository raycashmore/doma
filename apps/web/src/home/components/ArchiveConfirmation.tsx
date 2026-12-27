import { Archive } from 'lucide-react';
import { useState } from 'react';

import { Dialog } from '@/components/Dialog';

type ArchiveConfirmationProps = {
  title: string;
  archive: () => Promise<unknown>;
  onCancel: () => void;
  onArchived: () => void;
};

export function ArchiveConfirmation({ title, archive, onCancel, onArchived }: ArchiveConfirmationProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function confirm() {
    setPending(true);
    setError('');
    try {
      await archive();
      onArchived();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The item could not be archived. Try again.');
      setPending(false);
    }
  }

  return (
    <Dialog
      label={`Archive ${title}?`}
      className="home-dialog home-archive-confirmation"
      locked={pending}
      onDismiss={onCancel}
    >
      <div className="home-archive-confirmation-icon" aria-hidden="true">
        <Archive size={22} />
      </div>
      <h2>Archive {title}?</h2>
      <p>This item will be removed from the shared noticeboard for everyone. Its source record is kept.</p>
      {error ? (
        <p className="home-form-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="home-note-editor-actions">
        <button
          type="button"
          className="home-secondary-button"
          data-initial-focus
          disabled={pending}
          onClick={onCancel}
        >
          Cancel
        </button>
        <button type="button" className="home-archive-button" disabled={pending} onClick={() => void confirm()}>
          {pending ? 'Archiving…' : 'Archive item'}
        </button>
      </div>
    </Dialog>
  );
}
