import { useState } from 'react';

import { ExplainedError } from './describeError';
import { findPropertyValue } from './propertyValues';
import type { AutoCategorisationResult, ListStore } from './store/listStore';
import type { VisibleListItemsResult } from './types';
import type { SaveAction } from './useSaveAction';

function explain(result: AutoCategorisationResult) {
  if (result.status === 'failed') {
    return result.reason === 'provider_out_of_credits'
      ? 'The AI account has run out of credits. Add credits to OpenAI, then try again.'
      : 'Unable to categorise items.';
  }
  if (result.status === 'skipped') {
    return result.reason === 'missing_configuration'
      ? 'Configure AI categorisation in List settings first.'
      : 'AI returned an unusable categorisation. Try again.';
  }
  return null;
}

/** Fills in the list's AI categorisation property for items without one, then groups by it. */
export function useAutoCategorise(
  store: ListStore,
  { list, properties, activeItems }: VisibleListItemsResult,
  run: SaveAction['run']
) {
  const [isPending, setIsPending] = useState(false);
  const property = properties.find(
    (entry) => entry.type === 'select' && entry.categorisationInstruction && entry.options?.length
  );
  const unassignedCount = property ? activeItems.filter((item) => !findPropertyValue(item, property._id)).length : 0;

  async function start() {
    if (!property) return;
    setIsPending(true);
    await run(async () => {
      const result = await store.autoCategoriseUnassigned({ listPublicId: list.publicId });
      const problem = explain(result);
      if (problem) throw new ExplainedError(problem);
      if (result.status === 'applied' && result.assignmentCount > 0) {
        await run(
          () => store.setActiveGroupingProperty({ listPublicId: list.publicId, propertyId: property._id }),
          'Unable to save the grouping preference.'
        );
      }
    }, 'Unable to categorise items.');
    setIsPending(false);
  }

  return { property, unassignedCount, isPending, start };
}
