import { useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';

import type { RecipeFormValue } from '@/meals/types';
import { RecipeForm } from '@/meals/components/RecipeForm';
import { useRecipe, useUpdateRecipe } from '@/meals/recipeStore';

export const Route = createFileRoute('/meals/recipes/$recipeId_/edit')({ component: EditRecipeRoute });

function EditRecipeRoute() {
  const { recipeId } = Route.useParams();
  const recipe = useRecipe(recipeId);
  const updateRecipe = useUpdateRecipe();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  if (recipe === undefined) return <div className="h-full rounded-[28px] bg-warm-bg-card" aria-label="Loading meal" />;
  if (recipe === null)
    return (
      <div className="flex h-full items-center justify-center rounded-[28px] bg-warm-bg-card text-sm text-warm-text-secondary">
        Recipe unavailable.
      </div>
    );

  const initialValue: RecipeFormValue = {
    name: recipe.name,
    description: recipe.description,
    preparationTime: recipe.preparationTime,
    servingsLabel: recipe.servingsLabel,
    mealSuitabilityTags: recipe.mealSuitabilityTags,
    ingredientLines: recipe.ingredientLines,
    instructions: recipe.instructions
  };

  async function handleSubmit(value: RecipeFormValue) {
    setSubmitting(true);
    setSubmitError('');
    try {
      await updateRecipe({ publicId: recipeId, ...value });
      await navigate({ to: '/meals/recipes/$recipeId', params: { recipeId } });
    } catch {
      setSubmitError('The meal could not be saved. Try again.');
      setSubmitting(false);
    }
  }

  return (
    <RecipeForm
      mode="edit"
      initialValue={initialValue}
      onSubmit={handleSubmit}
      submitting={submitting}
      submitError={submitError}
      cancelRecipeId={recipeId}
    />
  );
}
