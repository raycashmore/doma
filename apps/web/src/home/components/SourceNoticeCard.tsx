import { Link } from '@tanstack/react-router';
import { Mail, Megaphone, TrendingUp } from 'lucide-react';

import { sourceLabel } from '../board';
import { CardOverflowMenu } from './CardOverflowMenu';
import { NoticeFacts } from './NoticeFacts';
import type { SourceNotice } from '../board';

const ICONS = {
  monthlySpendingInsight: TrendingUp,
  webhookNotice: Megaphone,
  forwardedEmail: Mail
} satisfies Record<SourceNotice['sourceKind'], typeof Mail>;

export function SourceNoticeCard({ item, onArchive }: { item: SourceNotice; onArchive: () => void }) {
  const Icon = ICONS[item.sourceKind];

  return (
    <article
      className={`home-board-card home-source-card home-source-card-${item.display} home-source-card-${item.priority} home-source-card-${item.sourceKind}`}
      aria-labelledby={`${item.id}-title`}
    >
      <div className="home-source-icon" aria-hidden="true">
        <Icon size={20} />
      </div>
      <p className="home-card-kicker">{sourceLabel(item)}</p>
      <h3 id={`${item.id}-title`}>{item.title}</h3>
      {item.detail ? <p className="home-source-detail">{item.detail}</p> : null}
      {item.sourceKind === 'forwardedEmail' ? <NoticeFacts facts={item.facts} /> : null}
      <CardOverflowMenu label={item.title} onArchive={onArchive} />
      {'destination' in item ? (
        <Link
          className="home-card-link"
          to={item.destination}
          aria-label={item.sourceApp === 'budget' ? 'Open Budget' : 'Open notice details'}
        />
      ) : null}
    </article>
  );
}
