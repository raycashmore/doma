import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

type ItemGroupProps = {
  label: string;
  count: number;
  isCollapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
};

export function ItemGroup({ label, count, isCollapsed, onToggle, children }: ItemGroupProps) {
  return (
    <section aria-label={label} className="min-w-0">
      <button
        type="button"
        aria-expanded={!isCollapsed}
        className="flex min-h-11 w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold hover:bg-warm-section-mortgage"
        onClick={onToggle}
      >
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={clsx('shrink-0 transition-transform', !isCollapsed && 'rotate-180')}
        />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <span className="rounded-full bg-warm-bg-card px-2 py-0.5 text-[11px] text-warm-text-secondary">{count}</span>
      </button>
      {isCollapsed ? null : children}
    </section>
  );
}
