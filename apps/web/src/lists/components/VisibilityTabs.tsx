import clsx from 'clsx';

import type { ListVisibility } from '../store/listStore';

const TABS = [
  { value: 'personal', label: 'Personal' },
  { value: 'shared', label: 'Shared' }
] satisfies Array<{ value: ListVisibility; label: string }>;

type VisibilityTabsProps = {
  label: string;
  value: ListVisibility;
  onChange: (value: ListVisibility) => void;
};

export function VisibilityTabs({ label, value, onChange }: VisibilityTabsProps) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 rounded-full bg-warm-section-mortgage p-1">
      {TABS.map((tab) => (
        <button
          key={tab.value}
          type="button"
          aria-pressed={value === tab.value}
          className={clsx(
            'flex-1 rounded-full px-3 py-2 text-[11px] font-bold',
            value === tab.value ? 'bg-warm-text-primary text-warm-text-on-dark' : 'text-warm-text-secondary'
          )}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
