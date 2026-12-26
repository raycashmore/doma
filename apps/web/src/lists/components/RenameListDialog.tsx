import { useState } from 'react';

import { useSaveAction } from '../useSaveAction';
import { DialogActions } from './DialogActions';
import type { ListCommands } from '../store/listStore';
import type { VisibleList } from '../types';
import { CardDialog } from '@/components/CardDialog';

type RenameListDialogProps = {
  list: VisibleList;
  renameList: ListCommands['renameList'];
  onDismiss: () => void;
};

export function RenameListDialog({ list, renameList, onDismiss }: RenameListDialogProps) {
  const [name, setName] = useState(list.name);
  const { error, isPending, run } = useSaveAction();

  async function rename() {
    if (await run(() => renameList({ publicId: list.publicId, name }), 'Unable to rename list.')) onDismiss();
  }

  return (
    <CardDialog title="Rename list" onDismiss={onDismiss}>
      <form
        className="mt-4"
        onSubmit={(event) => {
          event.preventDefault();
          void rename();
        }}
      >
        <input
          data-initial-focus
          value={name}
          aria-label="List name"
          className="w-full rounded-2xl border border-warm-border bg-warm-bg px-4 py-3 text-base md:text-sm"
          onChange={(event) => setName(event.target.value)}
        />
        <DialogActions
          error={error}
          submitLabel={isPending ? 'Saving…' : 'Save'}
          isSubmitDisabled={isPending || !name.trim()}
          onCancel={onDismiss}
        />
      </form>
    </CardDialog>
  );
}
