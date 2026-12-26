import { renderHook } from '@testing-library/react';
import { getFunctionName } from 'convex/server';
import { describe, expect, it, vi } from 'vitest';

import { SAMPLE_BOARD } from './sampleBoard';
import { useBoardStore } from './useBoardStore';
import type { FunctionReference } from 'convex/server';
import type { ManualNote } from './board';

const calls = vi.hoisted(() => vi.fn());
const convex = vi.hoisted<{ board: unknown }>(() => ({ board: undefined }));

vi.mock('@/config/runtime', () => ({ FIXTURE_MODE: false }));
vi.mock('convex/react', () => ({
  useQueries: () => ({ board: convex.board }),
  useMutation: (mutation: FunctionReference<'mutation'>) => (args: unknown) => calls(getFunctionName(mutation), args)
}));

describe('useBoardStore', () => {
  it('reports a failed read without throwing, and recovers', () => {
    convex.board = SAMPLE_BOARD;
    const view = renderHook(() => useBoardStore());
    expect(view.result.current).toMatchObject({ board: SAMPLE_BOARD, failed: false });

    convex.board = new Error('Server error');
    view.rerender();
    expect(view.result.current).toMatchObject({ board: undefined, failed: true });

    convex.board = SAMPLE_BOARD;
    view.rerender();
    expect(view.result.current).toMatchObject({ board: SAMPLE_BOARD, failed: false });
  });

  it('creates, updates and archives through the household backend', () => {
    const store = renderHook(() => useBoardStore()).result.current;
    const note = SAMPLE_BOARD.items.find((item) => item.kind === 'manualNote') as ManualNote;

    void store.saveNote(null, { title: 'New' });
    expect(calls).toHaveBeenLastCalledWith('home/manualNotes:createManualNote', { title: 'New' });
    void store.saveNote(note, { title: 'Changed' });
    expect(calls).toHaveBeenLastCalledWith('home/manualNotes:updateManualNote', {
      noteId: note.noteId,
      title: 'Changed'
    });
    void store.archive(note);
    expect(calls).toHaveBeenLastCalledWith('home/archives:archiveBoardItem', {
      occurrenceId: note.id,
      sourceKind: 'manualNote'
    });
  });
});
