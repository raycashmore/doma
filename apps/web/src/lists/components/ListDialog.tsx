import { CreateListDialog } from './CreateListDialog';
import { DeleteListDialog } from './DeleteListDialog';
import { RenameListDialog } from './RenameListDialog';
import type { ListStore, ListVisibility } from '../store/listStore';
import type { VisibleList } from '../types';

export type ListDialogState =
  | { kind: 'create'; visibility: ListVisibility }
  | { kind: 'rename'; list: VisibleList }
  | { kind: 'delete'; list: VisibleList };

type ListDialogProps = {
  store: ListStore;
  state: ListDialogState;
  openPublicId: string | null;
  onDismiss: () => void;
};

export function ListDialog({ store, state, openPublicId, onDismiss }: ListDialogProps) {
  switch (state.kind) {
    case 'create':
      return (
        <CreateListDialog initialVisibility={state.visibility} createList={store.createList} onDismiss={onDismiss} />
      );
    case 'rename':
      return <RenameListDialog list={state.list} renameList={store.renameList} onDismiss={onDismiss} />;
    case 'delete':
      return (
        <DeleteListDialog
          list={state.list}
          isOpenList={state.list.publicId === openPublicId}
          deleteList={store.deleteList}
          onDismiss={onDismiss}
        />
      );
  }
}
