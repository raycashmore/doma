import type { ListCommands, ListVisibility } from './store/listStore';
import type { VisibleList } from './types';

/** What the desktop sidebar and the mobile switcher share. */
export type ListPickerProps = {
  lists: Array<VisibleList>;
  openPublicId: string | null;
  tab: ListVisibility;
  onTabChange: (tab: ListVisibility) => void;
  onReorder: ListCommands['reorderList'];
  onCreate: () => void;
};
