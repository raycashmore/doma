import { findPropertyValue } from './propertyValues';
import { useSaveAction } from './useSaveAction';
import type { AutoCategorisationResult, ListStore } from './store/listStore';
import type { VisibleListItemsResult } from './types';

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
export function useAutoCategorise(store: ListStore, { list, properties, activeItems }: VisibleListItemsResult) {
  const { error, setError, isPending, run } = useSaveAction();
  const property = properties.find(
    (entry) => entry.type === 'select' && entry.categorisationInstruction && entry.options?.length
  );
  const unassignedCount = property ? activeItems.filter((item) => !findPropertyValue(item, property._id)).length : 0;

  async function start() {
    if (!property) return;
    await run(async () => {
      const result = await store.autoCategoriseUnassigned({ listPublicId: list.publicId });
      setError(explain(result));
      if (result.status === 'applied' && result.assignmentCount > 0) {
        await store.setActiveGroupingProperty({ listPublicId: list.publicId, propertyId: property._id });
      }
    }, 'Unable to categorise items.');
  }

  return { property, unassignedCount, error, isPending, start };
}
