/* eslint-disable @typescript-eslint/require-await -- async so that a thrown error rejects, as a Convex call does */
import { slugifyListName } from '@repo/convex/lists/model';
import { propertyValuePatch, reorderByIndex, topActiveSortOrder } from '@repo/convex/lists/transitions';

import { moveListWithinTab, withItemCompleted, withItemReopened } from './listChanges';
import type { VisibleList, VisibleListItem, VisibleListItemsResult, VisibleListProperty } from '../types';
import type { DefaultList, ListCommands } from './listStore';

type Snapshot = {
  lists: Array<VisibleList>;
  itemsByPublicId: Record<string, VisibleListItemsResult>;
  groupingByPublicId: Record<string, string | null>;
  defaultList: DefaultList | null;
};

/**
 * Sample-data store for local development without sign-in. It applies the shared pure transitions, so
 * placement and ordering match the Convex backend. Changes last until the page reloads.
 */
export class InMemoryListStore implements ListCommands {
  #snapshot: Snapshot;
  #listeners = new Set<() => void>();

  constructor(lists: Array<VisibleList>, itemsByPublicId: Record<string, VisibleListItemsResult>) {
    this.#snapshot = { lists, itemsByPublicId, groupingByPublicId: {}, defaultList: null };
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  getSnapshot = () => this.#snapshot;

  setDefaultList: ListCommands['setDefaultList'] = async ({ publicId }) => {
    const { name } = this.#requireList(publicId).list;
    this.#update({ defaultList: { publicId, name } });
  };

  setActiveGroupingProperty: ListCommands['setActiveGroupingProperty'] = async ({ listPublicId, propertyId }) => {
    const { properties } = this.#requireList(listPublicId);
    if (propertyId && !properties.some((property) => property._id === propertyId)) {
      throw new Error('List property unavailable');
    }
    this.#update({ groupingByPublicId: { ...this.#snapshot.groupingByPublicId, [listPublicId]: propertyId } });
  };

  createList: ListCommands['createList'] = async ({ name, visibility }) => {
    const resolvedName = name.trim() || 'Untitled list';
    // The public id is separate from the slug, so two lists can share a name.
    const list: VisibleList = {
      _id: `preview-${crypto.randomUUID()}`,
      publicId: `preview-list-${crypto.randomUUID()}`,
      slug: slugifyListName(resolvedName),
      name: resolvedName,
      visibility,
      createdByUserId: 'preview-user'
    };
    this.#update({
      lists: [...this.#snapshot.lists, list],
      itemsByPublicId: {
        ...this.#snapshot.itemsByPublicId,
        [list.publicId]: { list, properties: [], activeItems: [], completedItems: [] }
      }
    });
    return { publicId: list.publicId, slug: list.slug };
  };

  renameList: ListCommands['renameList'] = async ({ publicId, name }) => {
    const resolvedName = name.trim() || 'Untitled list';
    const slug = slugifyListName(resolvedName);
    this.#updateList(publicId, (current) => ({ ...current, list: { ...current.list, name: resolvedName, slug } }));
    this.#update({
      lists: this.#snapshot.lists.map((list) =>
        list.publicId === publicId ? { ...list, name: resolvedName, slug } : list
      )
    });
    return { publicId, slug };
  };

  deleteList: ListCommands['deleteList'] = async ({ publicId }) => {
    this.#requireList(publicId);
    const itemsByPublicId = { ...this.#snapshot.itemsByPublicId };
    delete itemsByPublicId[publicId];
    this.#update({ lists: this.#snapshot.lists.filter((list) => list.publicId !== publicId), itemsByPublicId });
  };

  reorderList: ListCommands['reorderList'] = async ({ publicId, targetIndex }) => {
    const { visibility } = this.#requireList(publicId).list;
    this.#update({ lists: moveListWithinTab(this.#snapshot.lists, { publicId, visibility, targetIndex }) });
  };

  createItem: ListCommands['createItem'] = ({ listPublicId, title }) =>
    this.createItems({ listPublicId, titles: [title] });

  createItems: ListCommands['createItems'] = async ({ listPublicId, titles }) => {
    const now = Date.now();
    this.#updateList(listPublicId, (current) => {
      const firstSortOrder = topActiveSortOrder(current.activeItems, titles.length);
      const created = titles.map((title, index) => ({
        _id: `preview-item-${crypto.randomUUID()}`,
        listId: current.list._id,
        title: title.trim(),
        sortOrder: firstSortOrder + index,
        createdAt: now,
        updatedAt: now,
        propertyValues: []
      }));
      return { ...current, activeItems: [...created, ...current.activeItems] };
    });
  };

  renameItem: ListCommands['renameItem'] = async ({ itemId, title }) => {
    this.#patchItem(itemId, (item) => ({ ...item, title: title.trim() }));
  };

  setItemNotes: ListCommands['setItemNotes'] = async ({ itemId, notes }) => {
    this.#patchItem(itemId, (item) => ({ ...item, notes: notes.trim() || undefined }));
  };

  // Deleting and completing leave gaps in the order, as the backend does.
  deleteItem: ListCommands['deleteItem'] = async ({ itemId }) => {
    this.#updateListOfItem(itemId, (current) => ({
      ...current,
      activeItems: current.activeItems.filter((item) => item._id !== itemId),
      completedItems: current.completedItems.filter((item) => item._id !== itemId)
    }));
  };

  completeItem: ListCommands['completeItem'] = async ({ itemId }) => {
    this.#updateListOfItem(itemId, (current) => withItemCompleted(current, itemId, Date.now()));
  };

  uncompleteItem: ListCommands['uncompleteItem'] = async ({ itemId }) => {
    this.#updateListOfItem(itemId, (current) => withItemReopened(current, itemId, Date.now()));
  };

  reorderItem: ListCommands['reorderItem'] = async ({ itemId, targetIndex }) => {
    this.#updateListOfItem(itemId, (current) => ({
      ...current,
      activeItems: reorderByIndex(current.activeItems, itemId, targetIndex)
    }));
  };

  clearCompleted: ListCommands['clearCompleted'] = async ({ listPublicId }) => {
    this.#updateList(listPublicId, (current) => ({ ...current, completedItems: [] }));
  };

  createProperty: ListCommands['createProperty'] = async ({ listPublicId, name, type, options }) => {
    this.#updateList(listPublicId, (current) => ({
      ...current,
      properties: [
        ...current.properties,
        {
          _id: `preview-property-${crypto.randomUUID()}`,
          listId: current.list._id,
          name: name.trim(),
          type,
          sortOrder: current.properties.length,
          options
        }
      ]
    }));
  };

  updateProperty: ListCommands['updateProperty'] = async ({ propertyId, name, options }) => {
    this.#patchProperty(propertyId, (property) => ({
      ...property,
      name: name.trim(),
      ...(options ? { options: options.map((option) => ({ id: option.id, label: option.label.trim() })) } : {})
    }));
    if (!options) return;
    const optionIds = new Set(options.map((option) => option.id));
    this.#filterValues(
      propertyId,
      (value) => value.listPropertyId !== propertyId || !value.selectOptionId || optionIds.has(value.selectOptionId)
    );
  };

  reorderProperty: ListCommands['reorderProperty'] = async ({ propertyId, targetIndex }) => {
    this.#updateListOfProperty(propertyId, (current) => ({
      ...current,
      properties: reorderByIndex(current.properties, propertyId, targetIndex)
    }));
  };

  removeProperty: ListCommands['removeProperty'] = async ({ propertyId }) => {
    this.#filterValues(propertyId, (value) => value.listPropertyId !== propertyId);
    this.#updateListOfProperty(propertyId, (current) => ({
      ...current,
      properties: current.properties
        .filter((property) => property._id !== propertyId)
        .map((property, index) => ({ ...property, sortOrder: index }))
    }));
  };

  setPropertyCategorisation: ListCommands['setPropertyCategorisation'] = async ({ propertyId, instruction }) => {
    // A list has at most one categorisation property.
    this.#updateListOfProperty(propertyId, (current) => ({
      ...current,
      properties: current.properties.map((property) => ({
        ...property,
        categorisationInstruction: property._id === propertyId ? instruction.trim() : undefined
      }))
    }));
  };

  clearPropertyCategorisation: ListCommands['clearPropertyCategorisation'] = async ({ propertyId }) => {
    this.#patchProperty(propertyId, (property) => ({ ...property, categorisationInstruction: undefined }));
  };

  // Sample data has no AI provider.
  autoCategoriseUnassigned: ListCommands['autoCategoriseUnassigned'] = async () => ({ status: 'idle' });

  setPropertyValue: ListCommands['setPropertyValue'] = async ({ itemId, propertyId, value }) => {
    const property = this.#requireListOfItem(itemId).properties.find((entry) => entry._id === propertyId);
    if (!property) throw new Error('List property unavailable');
    const patch = propertyValuePatch(property, value);
    this.#patchItem(itemId, (item) => {
      const existing = item.propertyValues.find((entry) => entry.listPropertyId === propertyId);
      const next = {
        _id: existing?._id ?? `preview-value-${crypto.randomUUID()}`,
        listItemId: itemId,
        listPropertyId: propertyId,
        ...patch
      };
      return {
        ...item,
        propertyValues: existing
          ? item.propertyValues.map((entry) => (entry === existing ? next : entry))
          : [...item.propertyValues, next]
      };
    });
  };

  clearPropertyValue: ListCommands['clearPropertyValue'] = async ({ itemId, propertyId }) => {
    this.#patchItem(itemId, (item) => ({
      ...item,
      propertyValues: item.propertyValues.filter((entry) => entry.listPropertyId !== propertyId)
    }));
  };

  #update(patch: Partial<Snapshot>) {
    this.#snapshot = { ...this.#snapshot, ...patch };
    for (const listener of this.#listeners) listener();
  }

  // Missing targets throw the backend's errors, so a stale command cannot look saved.
  #requireList(publicId: string) {
    const current = this.#snapshot.itemsByPublicId[publicId] as VisibleListItemsResult | undefined;
    if (!current) throw new Error('List unavailable');
    return current;
  }

  #requireListOfItem(itemId: string) {
    const owner = Object.values(this.#snapshot.itemsByPublicId).find((list) =>
      [...list.activeItems, ...list.completedItems].some((item) => item._id === itemId)
    );
    if (!owner) throw new Error('List item unavailable');
    return owner;
  }

  #updateList(publicId: string, updater: (current: VisibleListItemsResult) => VisibleListItemsResult) {
    const next = updater(this.#requireList(publicId));
    this.#update({ itemsByPublicId: { ...this.#snapshot.itemsByPublicId, [publicId]: next } });
  }

  #updateListOfItem(itemId: string, updater: (current: VisibleListItemsResult) => VisibleListItemsResult) {
    this.#updateList(this.#requireListOfItem(itemId).list.publicId, updater);
  }

  #updateListOfProperty(propertyId: string, updater: (current: VisibleListItemsResult) => VisibleListItemsResult) {
    const owner = Object.values(this.#snapshot.itemsByPublicId).find((list) =>
      list.properties.some((property) => property._id === propertyId)
    );
    if (!owner) throw new Error('List property unavailable');
    this.#updateList(owner.list.publicId, updater);
  }

  #patchItem(itemId: string, patch: (item: VisibleListItem) => VisibleListItem) {
    const apply = (item: VisibleListItem) => (item._id === itemId ? { ...patch(item), updatedAt: Date.now() } : item);
    this.#updateListOfItem(itemId, (current) => ({
      ...current,
      activeItems: current.activeItems.map(apply),
      completedItems: current.completedItems.map(apply)
    }));
  }

  #patchProperty(propertyId: string, patch: (property: VisibleListProperty) => VisibleListProperty) {
    this.#updateListOfProperty(propertyId, (current) => ({
      ...current,
      properties: current.properties.map((property) => (property._id === propertyId ? patch(property) : property))
    }));
  }

  #filterValues(propertyId: string, keep: (value: VisibleListItem['propertyValues'][number]) => boolean) {
    const apply = (item: VisibleListItem) => ({ ...item, propertyValues: item.propertyValues.filter(keep) });
    this.#updateListOfProperty(propertyId, (current) => ({
      ...current,
      activeItems: current.activeItems.map(apply),
      completedItems: current.completedItems.map(apply)
    }));
  }
}
