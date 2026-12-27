import { createMemoryHistory, createRouter } from '@tanstack/react-router';
import { describe, expect, it } from 'vitest';

import { routeTree } from '@/routeTree.gen';

describe('Meals landing route', () => {
  it('opens the Week view by default', async () => {
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: ['/meals/'] })
    });

    await router.load();

    expect(router.state.location.pathname).toBe('/meals/week');
  });

  it('direct-loads the recipe collection', async () => {
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: ['/meals/recipes/'] })
    });

    await router.load();

    expect(router.state.matches.at(-1)?.routeId).toBe('/meals/_tabs/recipes/');
  });
});
