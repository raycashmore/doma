type UnsavedTextProps = {
  label: string;
  onSave: () => void;
};

/**
 * Marks text whose save was rejected or never ran. The delay keeps it away from an ordinary quick save.
 * It sits in the field's padding: it appears as a tap on Close begins, and taking up space would move
 * the button away from the finger.
 */
export function UnsavedText({ label, onSave }: UnsavedTextProps) {
  return (
    <p className="absolute bottom-0 right-4 text-xs text-warm-accent animate-in fade-in fill-mode-backwards delay-1000 group-has-[:is(input,textarea):focus]/field:hidden">
      Not saved yet.{' '}
      <button
        type="button"
        aria-label={`Save ${label}`}
        className="relative font-semibold underline after:absolute after:-inset-2"
        onClick={onSave}
      >
        Save
      </button>
    </p>
  );
}
