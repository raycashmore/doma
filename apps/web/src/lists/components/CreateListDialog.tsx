import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { useSaveAction } from '../useSaveAction';
import { DialogActions } from './DialogActions';
import { VisibilityTabs } from './VisibilityTabs';
import type { ListCommands, ListVisibility } from '../store/listStore';
import { CardDialog } from '@/components/CardDialog';

type CreateListDialogProps = {
  initialVisibility: ListVisibility;
  createList: ListCommands['createList'];
  onDismiss: () => void;
};

export function CreateListDialog({ initialVisibility, createList, onDismiss }: CreateListDialogProps) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [visibility, setVisibility] = useState(initialVisibility);
  const { error, isPending, run } = useSaveAction();

  async function create() {
    const saved = await run(async () => {
      const { publicId, slug } = await createList({ name, visibility });
      await navigate({ to: '/lists/l/$publicId/{-$slug}', params: { publicId, slug } });
    }, 'Unable to create list.');
    if (saved) onDismiss();
  }

  return (
    <CardDialog title="New list" onDismiss={onDismiss}>
      <form
        className="mt-4"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <VisibilityTabs label="Who can see it" value={visibility} onChange={setVisibility} />
        <input
          data-initial-focus
          value={name}
          aria-label="List name"
          placeholder="New list name"
          className="mt-3 w-full rounded-2xl border border-warm-border bg-warm-bg px-4 py-3 text-base md:text-sm"
          onChange={(event) => setName(event.target.value)}
        />
        <DialogActions
          error={error}
          submitLabel={isPending ? 'Creating…' : 'Create list'}
          isSubmitDisabled={isPending || !name.trim()}
          onCancel={onDismiss}
        />
      </form>
    </CardDialog>
  );
}
