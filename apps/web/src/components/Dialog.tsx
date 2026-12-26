import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';

type DialogProps = {
  label: string;
  /** False shows the same element as part of the page, without a backdrop or focus trap. */
  modal?: boolean;
  className: string;
  onDismiss: () => void;
  children: ReactNode;
};

/**
 * A native dialog that is open for as long as it is mounted. The browser supplies the focus trap, the
 * inert page behind it, and returning focus to the control that opened it.
 */
export function Dialog({ label, modal = true, className, onDismiss, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressStartedOnBackdrop = useRef(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modal) dialog.showModal();
    else dialog.show();
    return () => dialog.close();
  }, [modal]);

  function dismiss() {
    // Fields save when they lose focus, which must happen before they are removed.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    onDismiss();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      className={className}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        dismiss();
      }}
      onClose={(event) => {
        // The browser can close it without asking, for example on a second Escape.
        if (event.target === event.currentTarget && !event.currentTarget.open) onDismiss();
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
