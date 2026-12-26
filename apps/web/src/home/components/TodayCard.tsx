import { Link } from '@tanstack/react-router';
import { Sun, TriangleAlert } from 'lucide-react';

import { formatBoardTime } from '../board';
import { CardOverflowMenu } from './CardOverflowMenu';
import type { TodayItem } from '../board';

type TodayCardProps = {
  item: TodayItem;
  timeZone: string;
  onArchive: () => void;
};

function withPeople(who: Array<string>, text: string) {
  return who.length > 0 ? `${who.join(', ')} — ${text}` : text;
}

export function TodayCard({ item, timeZone, onArchive }: TodayCardProps) {
  const hasBriefing = item.briefingStatus !== 'missing';
  const briefingTime = item.generatedAt ? formatBoardTime(item.generatedAt, timeZone).toUpperCase() : 'TODAY';

  return (
    <article className="home-board-card home-today-card" aria-labelledby={`${item.id}-title`}>
      <div className="home-card-kicker">
        <Sun size={16} aria-hidden="true" />
        <span>{hasBriefing ? `MORNING BRIEFING · ${briefingTime}` : 'TODAY'}</span>
      </div>
      <h3 id={`${item.id}-title`} className={hasBriefing ? undefined : 'sr-only'}>
        {item.headline}
      </h3>
      {item.briefingStatus === 'empty' ? (
        <p className="home-briefing-empty">Nothing needs attention in the morning briefing.</p>
      ) : null}

      <div className="home-today-lines">
        {item.morning.map((line) => (
          <p key={line.sourceIds.join(':')} className="home-today-line home-morning-line">
            <span aria-hidden="true" />
            {`Morning · ${withPeople(line.who, line.text)}`}
          </p>
        ))}
        {item.laterToday.map((event) => (
          <p key={event.id} className="home-today-line home-afternoon-line">
            <span aria-hidden="true" />
            {`${hasBriefing ? 'Afternoon · ' : ''}${withPeople(event.who, event.title)} · ${
              event.allDay ? 'All day' : formatBoardTime(event.start, timeZone)
            }`}
          </p>
        ))}
      </div>

      {item.watchouts.map((line) => (
        <p key={line.sourceIds.join(':')} className="home-watchout-line">
          <TriangleAlert size={17} aria-hidden="true" />
          {`Watchout · ${line.text}`}
        </p>
      ))}

      <CardOverflowMenu label={item.headline} onArchive={onArchive} />
      <Link className="home-card-link" to={item.destination} aria-label="Open Schedule" />
    </article>
  );
}
