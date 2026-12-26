import clsx from 'clsx';

type DialogActionsProps = {
  error: string | null;
  submitLabel: string;
  isSubmitDisabled: boolean;
  isDestructive?: boolean;
  onCancel: () => void;
};

/** The error line and buttons that end a dialog's form. */
export function DialogActions({
  error,
  submitLabel,
  isSubmitDisabled,
  isDestructive = false,
  onCancel
}: DialogActionsProps) {
  return (
    <>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-warm-accent">
          {error}
        </p>
      ) : null}
      <div className="mt-5 flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-full border border-warm-border px-4 py-3 text-sm font-medium text-warm-text-secondary"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitDisabled}
          className={clsx(
            'flex-1 rounded-full px-4 py-3 text-sm font-bold text-warm-text-on-dark disabled:opacity-60',
            isDestructive ? 'bg-warm-accent' : 'bg-warm-text-primary'
          )}
        >
          {submitLabel}
        </button>
      </div>
    </>
  );
}
