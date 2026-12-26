import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { boardItemTitle, formatBoardDate } from '../board';
import { useBoardStore } from '../useBoardStore';
import { ActiveBoard } from './ActiveBoard';
import { ArchiveConfirmation } from './ArchiveConfirmation';
import { BoardActions } from './BoardActions';
import { BoardLoading } from './BoardLoading';
import { ManualNoteEditor } from './ManualNoteEditor';
import type { BoardItem, ManualNote } from '../board';

import { LoadError } from '@/components/LoadError';
import { useHeaderActions } from '@/components/headerActionsContext';

export function HomeScreen() {
  const { board, failed, saveNote, archive } = useBoardStore();
  const [editing, setEditing] = useState<{ note: ManualNote | null } | null>(null);
  const [archiving, setArchiving] = useState<BoardItem | null>(null);
  const addNoteRef = useRef<HTMLButtonElement>(null);
  const date = board ? formatBoardDate(board.localDate) : 'Today';

  useHeaderActions(
    useMemo(
      () => <BoardActions date={date} addNoteRef={addNoteRef} onAddNote={() => setEditing({ note: null })} />,
      [date]
    )
  );

  function finishArchive() {
    // The card that opened the dialog is going, so focus moves somewhere that stays.
    flushSync(() => setArchiving(null));
    addNoteRef.current?.focus();
  }

  return (
    <div className="home-page flex min-h-full flex-col md:h-full md:overflow-y-auto md:rounded-3xl">
      <section className="home-noticeboard-shell" aria-label="Noticeboard">
        {failed ? (
          <LoadError title="Household noticeboard is unavailable" reset={() => window.location.reload()} />
        ) : board ? (
          <ActiveBoard board={board} onEditNote={(note) => setEditing({ note })} onArchive={setArchiving} />
        ) : (
          <BoardLoading />
        )}
      </section>

      {editing ? (
        <ManualNoteEditor
          note={editing.note}
          save={(input) => saveNote(editing.note, input)}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {archiving ? (
        <ArchiveConfirmation
          title={boardItemTitle(archiving)}
          archive={() => archive(archiving)}
          onCancel={() => setArchiving(null)}
          onArchived={finishArchive}
        />
      ) : null}
    </div>
  );
}
