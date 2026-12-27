import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSampleStore, renderLists } from '@/test/renderLists';

const ROW_HEIGHT = 40;

// The keyboard drag looks for the next row by position, and jsdom gives every element the same one.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function rect(this: HTMLElement) {
    const row = this.closest('li');
    const index = row?.parentElement ? [...row.parentElement.children].indexOf(row) : 0;
    return new DOMRect(0, index * ROW_HEIGHT, 200, ROW_HEIGHT);
  });
});
afterEach(() => vi.restoreAllMocks());

function names(list: string) {
  return within(screen.getByRole('list', { name: list }))
    .getAllByRole('button', { name: /^Drag to reorder / })
    .map((handle) => handle.getAttribute('aria-label')?.replace('Drag to reorder ', ''));
}

async function moveFirstRowDown(list: string) {
  const [handle] = within(await screen.findByRole('list', { name: list })).getAllByRole('button', {
    name: /^Drag to reorder /
  });
  handle.focus();
  fireEvent.keyDown(handle, { code: 'Space' });
  // The library starts listening for arrow keys after pickup.
  await new Promise((resolve) => setTimeout(resolve, 100));
  fireEvent.keyDown(document, { code: 'ArrowDown' });
  await new Promise((resolve) => setTimeout(resolve, 100));
  fireEvent.keyDown(document, { code: 'Space' });
}

describe('a rejected new order', () => {
  it.each([
    { list: 'Active items', command: 'reorderItem', message: 'Unable to save the new item order.' },
    { list: 'Lists', command: 'reorderList', message: 'Unable to save the new list order.' },
    { list: 'Properties', command: 'reorderProperty', message: 'Unable to save the new property order.' }
  ] as const)('shows at once in $list, then goes back with a message', async ({ list, command, message }) => {
    const store = createSampleStore();
    let reject!: () => void;
    const answer = new Promise<void>((resolve) => {
      reject = resolve;
    });
    const apply = store[command] as (input: Record<string, unknown>) => Promise<void>;
    // Stands in for Convex: the change shows straight away and is undone when the server refuses it.
    vi.spyOn(store, command).mockImplementation(async (input: { targetIndex: number }) => {
      await apply(input);
      await answer;
      await apply({ ...input, targetIndex: 0 });
      throw new Error('Server Error');
    });

    renderLists({ store });
    if (list === 'Properties') fireEvent.click(await screen.findByRole('button', { name: 'List settings' }));
    await screen.findByRole('list', { name: list });
    const before = names(list);
    await moveFirstRowDown(list);
    await waitFor(() => expect(names(list)).toEqual([before[1], before[0], ...before.slice(2)]));

    reject();
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(names(list)).toEqual(before);
  });
});
