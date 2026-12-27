import { useLayoutEffect, useRef } from 'react';
import { leaveField } from './leaveField';
import type { ReactNode } from 'react';

type DialogProps = {
  label: string;
  /** False shows the same element as part of the page, without a backdrop or focus trap. */
  modal?: boolean;
  /** Keeps it open, for example while a save is under way and its result still has to be shown. */
  locked?: boolean;
  className: string;
  onDismiss: () => void;
  children: ReactNode;
};

/**
 * A native dialog that is open for as long as it is mounted. The browser supplies the focus trap, the
 * inert page behind it, and returning focus to the control that opened it.
 */
export function Dialog({ label, modal = true, locked = false, className, onDismiss, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressStartedOnBackdrop = useRef(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modal) dialog.showModal();
    else dialog.show();
    // Opening focuses the first control. React's own autoFocus runs before that, so it cannot choose another.
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    return () => dialog.close();
  }, [modal]);

  function dismiss() {
    if (locked) return;
    leaveField();
    onDismiss();
  }

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-label={label}
      className={className}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        dismiss();
      }}
      onClose={(event) => {
        // The browser can close it without asking, for example on a second Escape.
        if (event.target !== event.currentTarget || event.currentTarget.open) return;
        if (!locked) onDismiss();
        else if (modal) event.currentTarget.showModal();
        else event.currentTarget.show();
      }}
      onPointerDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (modal && pressStartedOnBackdrop.current && event.target === event.currentTarget) dismiss();
      }}
    >
      {children}
    </dialog>
  );
}
