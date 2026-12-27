import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ManualNoteEditor } from './ManualNoteEditor';

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.submit(screen.getByRole('form', { name: 'Note details' }));
const valueOf = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;

describe('ManualNoteEditor', () => {
  it('saves a new note once, then closes', async () => {
    let finish = () => {};
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const onClose = vi.fn();
    render(<ManualNoteEditor note={null} save={save} onClose={onClose} />);

    type('Title', 'Return library books');
    type('Details (optional)', 'Leave them by the door');
    type('Due date (optional)', '2026-07-20');
    submit();
    submit();

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({
      title: 'Return library books',
      detail: 'Leave them by the door',
      dueDate: '2026-07-20'
    });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Saving…' }).disabled).toBe(true);
    // Leaving now would hide whether it saved.
    const dialog = screen.getByRole<HTMLDialogElement>('dialog');
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    // A second Escape makes the browser close it regardless.
    dialog.close();
    fireEvent(dialog, new Event('close'));
    expect(dialog.open).toBe(true);
    expect(onClose).not.toHaveBeenCalled();

    finish();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('keeps what was typed when the save fails', async () => {
    const save = vi.fn().mockRejectedValue(new Error('Title is required'));
    render(<ManualNoteEditor note={null} save={save} onClose={vi.fn()} />);
    type('Details (optional)', 'Keep this detail');
    submit();

    expect((await screen.findByRole('alert')).textContent).toContain('Title is required');
    expect(valueOf('Details (optional)')).toBe('Keep this detail');
    expect(document.activeElement).toBe(screen.getByLabelText('Title'));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add note' }).disabled).toBe(false);
  });

  it('starts from the note being edited', () => {
    render(
      <ManualNoteEditor note={{ title: 'Existing note', dueDate: '2026-07-21' }} save={vi.fn()} onClose={vi.fn()} />
    );
    expect(screen.getByRole('dialog', { name: 'Edit note' })).toBeTruthy();
    expect(valueOf('Title')).toBe('Existing note');
    expect(valueOf('Due date (optional)')).toBe('2026-07-21');
  });
});
