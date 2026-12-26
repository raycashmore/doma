import { Link } from '@tanstack/react-router';
import { Utensils } from 'lucide-react';

import { boardItemTitle } from '../board';
import { CardOverflowMenu } from './CardOverflowMenu';
import type { MealsItem } from '../board';

export function MealsCard({ item, onArchive }: { item: MealsItem; onArchive: () => void }) {
  const title = boardItemTitle(item);

  return (
    <article className="home-board-card home-meals-card" aria-labelledby={`${item.id}-title`}>
      <Utensils size={22} aria-hidden="true" />
      <p className="home-card-kicker">TODAY&apos;S MEALS</p>
      <h3 id={`${item.id}-title`} className="sr-only">
        {title}
      </h3>
      <div className="home-meal-summary">
        <p>{`School lunch · ${item.schoolLunch ?? 'Not planned'}`}</p>
        <p>{`Dinner · ${item.dinner ?? 'Not planned'}`}</p>
      </div>
      <p className="home-card-detail">From this week’s meal plan</p>
      <CardOverflowMenu label={title} onArchive={onArchive} />
      <Link className="home-card-link" to={item.destination} aria-label="Open Meals" />
    </article>
  );
}
