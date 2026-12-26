import { useNavigate } from '@tanstack/react-router';

import { useSaveAction } from '../useSaveAction';
import { DialogActions } from './DialogActions';
import type { ListCommands } from '../store/listStore';
import type { VisibleList } from '../types';
import { CardDialog } from '@/components/CardDialog';

type DeleteListDialogProps = {
  list: VisibleList;
  isOpenList: boolean;
  deleteList: ListCommands['deleteList'];
  onDismiss: () => void;
};

export function DeleteListDialog({ list, isOpenList, deleteList, onDismiss }: DeleteListDialogProps) {
  const navigate = useNavigate();
  const { error, isPending, run } = useSaveAction();

  async function confirmDelete() {
    if (!(await run(() => deleteList({ publicId: list.publicId }), 'Unable to delete list.'))) return;
    onDismiss();
    if (isOpenList) await navigate({ to: '/lists', replace: true });
  }

  return (
    <CardDialog title="Delete list" onDismiss={onDismiss}>
      <p className="mt-2 text-sm text-warm-text-secondary">
        This deletes {list.name} and all its items
        {list.visibility === 'shared' ? ' for everyone in the household' : ''}.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void confirmDelete();
        }}
      >
        <DialogActions
          error={error}
          submitLabel={isPending ? 'Deleting…' : 'Delete'}
          isSubmitDisabled={isPending}
          isDestructive
          onCancel={onDismiss}
        />
      </form>
    </CardDialog>
  );
}
