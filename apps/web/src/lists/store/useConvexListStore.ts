import { api } from '@repo/convex';
import { useAction, useMutation, useQuery } from 'convex/react';
import * as optimistic from './optimisticUpdates';
import type { FunctionArgs } from 'convex/server';

import type { ListStore } from './listStore';

// The screen holds plain string ids. Convex checks each one when a command runs.
type ItemId = FunctionArgs<typeof api.lists.mutations.completeListItem>['itemId'];
type PropertyId = FunctionArgs<typeof api.lists.mutations.reorderListProperty>['propertyId'];

export function useConvexListStore(publicId: string | null): ListStore {
  const lists = useQuery(api.lists.queries.listVisibleToMe, {});
  const selected = useQuery(api.lists.queries.getVisibleListItemsByPublicId, publicId ? { publicId } : 'skip');
  const defaultList = useQuery(api.lists.queries.getDefaultList, {});
  const activeGroupingPropertyId = useQuery(
    api.lists.preferences.getActiveGroupingProperty,
    publicId ? { listPublicId: publicId } : 'skip'
  );

  const createList = useMutation(api.lists.mutations.createList);
  const renameList = useMutation(api.lists.mutations.renameList);
  const deleteList = useMutation(api.lists.mutations.deleteList);
  const reorderList = useMutation(api.lists.preferences.reorderList).withOptimisticUpdate(optimistic.reorderList);
  const setDefaultList = useMutation(api.lists.bot.setDefaultList).withOptimisticUpdate(optimistic.setDefaultList);
  const setActiveGroupingProperty = useMutation(api.lists.preferences.setActiveGroupingProperty).withOptimisticUpdate(
    optimistic.setActiveGrouping
  );
  const createItem = useMutation(api.lists.mutations.createListItem);
  const createItems = useMutation(api.lists.mutations.createListItems);
  const renameItem = useMutation(api.lists.mutations.renameListItem);
  const setItemNotes = useMutation(api.lists.mutations.setListItemNotes);
  const deleteItem = useMutation(api.lists.mutations.deleteListItem);
  const completeItem = useMutation(api.lists.mutations.completeListItem).withOptimisticUpdate(optimistic.completeItem);
  const uncompleteItem = useMutation(api.lists.mutations.uncompleteListItem).withOptimisticUpdate(
    optimistic.reopenItem
  );
  const reorderItem = useMutation(api.lists.mutations.reorderListItem).withOptimisticUpdate(optimistic.reorderItem);
  const clearCompleted = useMutation(api.lists.mutations.clearCompletedListItems);
  const createProperty = useMutation(api.lists.mutations.createListProperty);
  const updateProperty = useMutation(api.lists.mutations.updateListProperty);
  const reorderProperty = useMutation(api.lists.mutations.reorderListProperty).withOptimisticUpdate(
    optimistic.reorderProperty
  );
  const removeProperty = useMutation(api.lists.mutations.removeListProperty);
  const setPropertyCategorisation = useMutation(api.lists.mutations.setListPropertyCategorisation);
  const clearPropertyCategorisation = useMutation(api.lists.mutations.clearListPropertyCategorisation);
  const setPropertyValue = useMutation(api.lists.mutations.setListItemPropertyValue);
  const clearPropertyValue = useMutation(api.lists.mutations.clearListItemPropertyValue);
  const autoCategoriseUnassigned = useAction(api.lists.categorisation.autoCategoriseUnassignedItems);

  return {
    lists,
    selected,
    defaultList: defaultList ?? null,
    activeGroupingPropertyId: activeGroupingPropertyId ?? null,

    createList,
    renameList,
    autoCategoriseUnassigned,
    async deleteList(input) {
      await deleteList(input);
    },
    async reorderList(input) {
      await reorderList(input);
    },
    async setDefaultList(input) {
      await setDefaultList(input);
    },
    async setActiveGroupingProperty({ listPublicId, propertyId }) {
      await setActiveGroupingProperty({ listPublicId, propertyId: propertyId as PropertyId | null });
    },
    async createItem(input) {
      await createItem(input);
    },
    async createItems(input) {
      await createItems(input);
    },
    async renameItem({ itemId, title }) {
      await renameItem({ itemId: itemId as ItemId, title });
    },
    async setItemNotes({ itemId, notes }) {
      await setItemNotes({ itemId: itemId as ItemId, notes });
    },
    async deleteItem({ itemId }) {
      await deleteItem({ itemId: itemId as ItemId });
    },
    async completeItem({ itemId }) {
      await completeItem({ itemId: itemId as ItemId });
    },
    async uncompleteItem({ itemId }) {
      await uncompleteItem({ itemId: itemId as ItemId });
    },
    async reorderItem({ itemId, targetIndex }) {
      await reorderItem({ itemId: itemId as ItemId, targetIndex });
    },
    async clearCompleted(input) {
      await clearCompleted(input);
    },
    async createProperty(input) {
      await createProperty(input);
    },
    async updateProperty({ propertyId, name, options }) {
      await updateProperty({ propertyId: propertyId as PropertyId, name, options });
    },
    async reorderProperty({ propertyId, targetIndex }) {
      await reorderProperty({ propertyId: propertyId as PropertyId, targetIndex });
    },
    async removeProperty({ propertyId }) {
      await removeProperty({ propertyId: propertyId as PropertyId });
    },
    async setPropertyCategorisation({ propertyId, instruction }) {
      await setPropertyCategorisation({ propertyId: propertyId as PropertyId, instruction });
    },
    async clearPropertyCategorisation({ propertyId }) {
      await clearPropertyCategorisation({ propertyId: propertyId as PropertyId });
    },
    async setPropertyValue({ itemId, propertyId, value }) {
      await setPropertyValue({ itemId: itemId as ItemId, propertyId: propertyId as PropertyId, value });
    },
    async clearPropertyValue({ itemId, propertyId }) {
      await clearPropertyValue({ itemId: itemId as ItemId, propertyId: propertyId as PropertyId });
    }
  };
}
