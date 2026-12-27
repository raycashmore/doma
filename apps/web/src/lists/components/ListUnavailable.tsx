export function ListUnavailable({ onChooseList }: { onChooseList: () => void }) {
  return (
    <div className="rounded-[24px] border border-warm-border bg-warm-bg p-6 text-sm text-warm-text-secondary">
      <h2 className="mb-2 font-warm-display text-xl font-semibold text-warm-text-primary">This list is unavailable</h2>
      <p>It may have been deleted, or it is no longer shared with you.</p>
      <button
        type="button"
        className="mt-4 rounded-full bg-warm-text-primary px-4 py-2 font-semibold text-warm-text-on-dark min-[900px]:hidden"
        onClick={onChooseList}
      >
        Choose another list
      </button>
    </div>
  );
}
