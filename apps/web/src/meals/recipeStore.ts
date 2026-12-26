import { useMutation, useQuery } from 'convex/react';
import { api } from '@repo/convex';

import type { RecipeFormValue, RecipeView } from '@/meals/types';
import { FIXTURE_MODE } from '@/config/runtime';
import { createFixtureRecipe, getFixtureRecipe, updateFixtureRecipe } from '@/meals/fixtureRecipes';

type SavedRecipe = { publicId: string };

/** `undefined` while loading, `null` when there is no such recipe. */
function useConvexRecipe(publicId: string): RecipeView | null | undefined {
  return useQuery(api.meals.queries.getRecipeByPublicId, { publicId });
}

function useConvexCreateRecipe(): (value: RecipeFormValue) => Promise<SavedRecipe> {
  return useMutation(api.meals.mutations.createRecipe);
}

function useConvexUpdateRecipe(): (recipe: RecipeView) => Promise<SavedRecipe> {
  return useMutation(api.meals.mutations.updateRecipe);
}

function saveFixtureRecipe({ publicId, ...value }: RecipeView): SavedRecipe {
  return updateFixtureRecipe(publicId, value);
}

export const useRecipe = FIXTURE_MODE ? getFixtureRecipe : useConvexRecipe;
export const useCreateRecipe = FIXTURE_MODE ? () => createFixtureRecipe : useConvexCreateRecipe;
export const useUpdateRecipe = FIXTURE_MODE ? () => saveFixtureRecipe : useConvexUpdateRecipe;
