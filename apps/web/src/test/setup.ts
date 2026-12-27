import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom has the dialog element but not its methods. Browser tests cover focus and the backdrop.
function open(this: HTMLDialogElement) {
  this.open = true;
}
HTMLDialogElement.prototype.show = open;
HTMLDialogElement.prototype.showModal = open;
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
};

window.scrollTo = () => {};
// Wide layout, so the details panel is part of the page.
window.matchMedia = (query) =>
  ({
    matches: query === '(min-width: 900px)',
    addEventListener() {},
    removeEventListener() {}
  }) as unknown as MediaQueryList;

afterEach(() => {
  cleanup();
  localStorage.clear();
});
