import { createRouter } from '@tanstack/react-router';

import { NotFound } from './components/NotFound';
import { routeTree } from './routeTree.gen';

export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    // On phones the page scrolls inside the shell's `main`, which stays put when the area changes.
    scrollToTopSelectors: ['main'],
    defaultNotFoundComponent: NotFound
  });
}
