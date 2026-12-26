import { ManualNoteCard } from './ManualNoteCard';
import { MealsCard } from './MealsCard';
import { SourceNoticeCard } from './SourceNoticeCard';
import { TodayCard } from './TodayCard';
import type { Board, BoardItem, ManualNote } from '../board';

type ActiveBoardProps = {
  board: Board;
  onEditNote: (note: ManualNote) => void;
  onArchive: (item: BoardItem) => void;
};

export function ActiveBoard({ board, onEditNote, onArchive }: ActiveBoardProps) {
  // Without a briefing, Today is worth a card only while it has events left to list.
  const today = board.items
    .filter((item) => item.kind === 'today')
    .find((item) => item.briefingStatus !== 'missing' || item.laterToday.length > 0);
  const meals = board.items.find((item) => item.kind === 'meals');
  const manualNotes = board.items.filter((item) => item.kind === 'manualNote');
  const sourceNotices = board.items.filter((item) => item.kind === 'sourceNotice');

  return (
    <div className="home-active-board">
      {today ? <TodayCard item={today} timeZone={board.timeZone} onArchive={() => onArchive(today)} /> : null}
      {meals ? <MealsCard item={meals} onArchive={() => onArchive(meals)} /> : null}
      {manualNotes.map((note) => (
        <ManualNoteCard key={note.id} note={note} onEdit={() => onEditNote(note)} onArchive={() => onArchive(note)} />
      ))}
      {sourceNotices.map((item) => (
        <SourceNoticeCard key={item.id} item={item} onArchive={() => onArchive(item)} />
      ))}
      {manualNotes.length === 0 && sourceNotices.length === 0 ? (
        <p className="home-board-empty">Nothing else needs attention right now.</p>
      ) : null}
    </div>
  );
}
