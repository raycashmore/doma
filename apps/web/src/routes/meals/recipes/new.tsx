import { useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';

import type { RecipeFormValue } from '@/meals/types';
import { RecipeForm } from '@/meals/components/RecipeForm';
import { useCreateRecipe } from '@/meals/recipeStore';

export const Route = createFileRoute('/meals/recipes/new')({ component: NewRecipeRoute });

function NewRecipeRoute() {
  const createRecipe = useCreateRecipe();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  async function handleSubmit(value: RecipeFormValue) {
    setSubmitting(true);
    setSubmitError('');
    try {
      const recipe = await createRecipe(value);
      await navigate({ to: '/meals/recipes/$recipeId', params: { recipeId: recipe.publicId } });
    } catch {
      setSubmitError('The meal could not be saved. Try again.');
      setSubmitting(false);
    }
  }

  return <RecipeForm mode="create" onSubmit={handleSubmit} submitting={submitting} submitError={submitError} />;
}
