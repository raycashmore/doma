import { createFileRoute } from '@tanstack/react-router';

import { RecipeDetail } from '@/meals/components/RecipeDetail';
import { useRecipe } from '@/meals/recipeStore';

export const Route = createFileRoute('/meals/recipes/$recipeId')({ component: RecipeDetailRoute });

function RecipeDetailRoute() {
  const { recipeId } = Route.useParams();
  const recipe = useRecipe(recipeId);

  if (recipe === undefined) return <div className="h-full rounded-[28px] bg-warm-bg-card" aria-label="Loading meal" />;
  if (recipe === null)
    return (
      <div className="flex h-full items-center justify-center rounded-[28px] bg-warm-bg-card text-sm text-warm-text-secondary">
        Recipe unavailable.
      </div>
    );

  return <RecipeDetail recipe={recipe} />;
}
