import { ChevronDown, Settings, Users } from 'lucide-react';

import type { VisibleList } from '../types';

type ListHeaderProps = {
  list: VisibleList;
  isSettingsOpen: boolean;
  onOpenSwitcher: () => void;
  onToggleSettings: () => void;
};

export function ListHeader({ list, isSettingsOpen, onOpenSwitcher, onToggleSettings }: ListHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <button
        type="button"
        aria-haspopup="dialog"
        className="flex min-w-0 items-center gap-2 rounded-full bg-warm-bg-dark px-5 py-2.5 text-base font-semibold text-warm-text-on-dark min-[900px]:hidden"
        onClick={onOpenSwitcher}
      >
        {list.visibility === 'shared' ? (
          <span className="shrink-0" title="Shared list">
            <Users size={16} aria-hidden="true" />
          </span>
        ) : null}
        <span className="truncate">{list.name}</span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0" />
      </button>
      <h2 className="hidden min-w-0 truncate font-warm-display text-xl font-semibold min-[900px]:block">{list.name}</h2>
      <button
        type="button"
        aria-label="List settings"
        aria-expanded={isSettingsOpen}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-warm-border text-warm-text-secondary hover:text-warm-text-primary"
        onClick={onToggleSettings}
      >
        <Settings size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
