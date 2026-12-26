import { StickyNote } from 'lucide-react';

import { dueLabel } from '../board';
import { CardOverflowMenu } from './CardOverflowMenu';
import type { ManualNote } from '../board';

type ManualNoteCardProps = {
  note: ManualNote;
  onEdit: () => void;
  onArchive: () => void;
};

export function ManualNoteCard({ note, onEdit, onArchive }: ManualNoteCardProps) {
  return (
    <article
      className={`home-board-card home-source-card home-source-card-${note.display} home-source-card-${note.priority} home-manual-note-card`}
      aria-labelledby={`${note.id}-title`}
    >
      <div className="home-source-icon" aria-hidden="true">
        <StickyNote size={20} />
      </div>
      <p className="home-card-kicker">{dueLabel(note.dueState, note.dueDate, 'Shared note')}</p>
      <h3 id={`${note.id}-title`}>{note.title}</h3>
      {note.detail ? <p className="home-source-detail">{note.detail}</p> : null}
      <CardOverflowMenu label={note.title} onArchive={onArchive} />
      <button className="home-card-link" type="button" aria-label={`Edit note: ${note.title}`} onClick={onEdit} />
    </article>
  );
}
