import { Plus } from 'lucide-react';

export function NoLists({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="rounded-[24px] border border-warm-border bg-warm-bg p-6 text-sm text-warm-text-secondary">
      <p>You have no lists yet. Create one to get started.</p>
      <button
        type="button"
        className="mt-4 inline-flex items-center gap-2 rounded-full bg-warm-text-primary px-4 py-2 font-semibold text-warm-text-on-dark"
        onClick={onCreate}
      >
        <Plus size={16} aria-hidden="true" /> Create list
      </button>
    </div>
  );
}
