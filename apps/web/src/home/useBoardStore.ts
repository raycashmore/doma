import { api } from '@repo/convex';
import { useRefreshToken } from '@repo/shell';
import { useMutation, useQueries } from 'convex/react';
import { useMemo, useState } from 'react';

import { SAMPLE_BOARD } from './sampleBoard';
import type { Board, BoardItem, ManualNote, NoteInput } from './board';

import { FIXTURE_MODE } from '@/config/runtime';
import { useLastResult } from '@/lib/useLastResult';

type BoardStore = {
  /** `undefined` while first loading. */
  board: Board | undefined;
  /** The board could not be read. Reported rather than thrown, so a note being typed is not lost. */
  failed: boolean;
  /** Adds a note, or changes the one given. */
  saveNote: (note: ManualNote | null, input: NoteInput) => Promise<unknown>;
  archive: (item: BoardItem) => Promise<unknown>;
};

function useConvexBoardStore(): BoardStore {
  const refreshToken = useRefreshToken();
  const requests = useMemo(
    () => ({ board: { query: api.home.activeBoard.activeBoard, args: { refreshToken } } }),
    [refreshToken]
  );
  const result = useLastResult<Board | Error>(useQueries(requests).board);
  const createNote = useMutation(api.home.manualNotes.createManualNote);
  const updateNote = useMutation(api.home.manualNotes.updateManualNote);
  const archiveItem = useMutation(api.home.archives.archiveBoardItem);

  return {
    board: result instanceof Error ? undefined : result,
    failed: result instanceof Error,
    saveNote: (note, input) => (note ? updateNote({ noteId: note.noteId, ...input }) : createNote(input)),
    archive: (item) => archiveItem({ occurrenceId: item.id, sourceKind: item.sourceKind })
  };
}

function useFixtureBoardStore(): BoardStore {
  const [board, setBoard] = useState<Board>(SAMPLE_BOARD);
  const setItems = (change: (items: Array<BoardItem>) => Array<BoardItem>) => {
    setBoard((current) => ({ ...current, items: change(current.items) }));
    return Promise.resolve();
  };

  return {
    board,
    failed: false,
    saveNote: (note, input) => {
      const fields = {
        title: input.title,
        detail: input.detail,
        dueDate: input.dueDate,
        dueState: input.dueDate ? ('upcoming' as const) : ('none' as const)
      };
      if (note) return setItems((items) => items.map((item) => (item.id === note.id ? { ...note, ...fields } : item)));
      const noteId = `sample-${Date.now()}` as ManualNote['noteId'];
      const added: ManualNote = {
        kind: 'manualNote',
        id: `manualNote:${noteId}`,
        noteId,
        sourceKind: 'manualNote',
        sourceApp: 'home',
        display: 'standard',
        priority: 'medium',
        ...fields,
        authorUserId: 'household-user-1',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      return setItems((items) => [...items, added]);
    },
    archive: (item) => setItems((items) => items.filter((candidate) => candidate.id !== item.id))
  };
}

export const useBoardStore = FIXTURE_MODE ? useFixtureBoardStore : useConvexBoardStore;
