import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ArchiveConfirmation } from './ArchiveConfirmation';

describe('ArchiveConfirmation', () => {
  it('archives only after it is confirmed, and can be retried when that fails', async () => {
    const archive = vi.fn().mockRejectedValueOnce(new Error('Archive failed.')).mockResolvedValueOnce(null);
    const onArchived = vi.fn();
    render(<ArchiveConfirmation title="Library books" archive={archive} onCancel={vi.fn()} onArchived={onArchived} />);
    expect(screen.getByText(/removed from the shared noticeboard for everyone/)).toBeTruthy();
    expect(archive).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Archive item' }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Archiving…' }).disabled).toBe(true);
    expect((await screen.findByRole('alert')).textContent).toContain('Archive failed.');
    expect(onArchived).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Archive item' }));
    await waitFor(() => expect(onArchived).toHaveBeenCalledOnce());
  });
});
