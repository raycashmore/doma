/**
 * Fields save when they lose focus, which must happen before their dialog closes. Focus moves to the
 * dialog rather than nowhere, because the browser only returns it to the opener from inside.
 */
export function leaveField() {
  document.activeElement?.closest('dialog')?.focus();
}
