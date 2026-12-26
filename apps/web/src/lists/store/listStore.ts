import type { ListItemPropertyValueInput } from '@repo/convex/lists/transitions';

import type { PropertyOption } from '../propertyOptions';
import type { VisibleList, VisibleListItemsResult, VisibleListProperty } from '../types';

export type ListVisibility = VisibleList['visibility'];
export type ListRouteTarget = { publicId: string; slug: string };

/** The signed-in person's default list, where captures that name no list go. */
export type DefaultList = { publicId: string; name: string };

export type AutoCategorisationResult =
  | { status: 'applied'; assignmentCount: number }
  | { status: 'idle' }
  | { status: 'skipped'; reason: 'invalid_response' | 'missing_configuration' }
  | { status: 'failed'; reason: 'provider_failure' | 'provider_out_of_credits' };

/** The commands the Lists screen can run. Each rejects when the change was not saved. */
export type ListCommands = {
  createList: (input: { name: string; visibility: ListVisibility }) => Promise<ListRouteTarget>;
  renameList: (input: { publicId: string; name: string }) => Promise<ListRouteTarget>;
  deleteList: (input: { publicId: string }) => Promise<void>;
  /** Move a list within its tab, in the signed-in person's order only. */
  reorderList: (input: { publicId: string; targetIndex: number }) => Promise<void>;
  setDefaultList: (input: { publicId: string }) => Promise<void>;
  setActiveGroupingProperty: (input: { listPublicId: string; propertyId: string | null }) => Promise<void>;

  createItem: (input: { listPublicId: string; title: string }) => Promise<void>;
  createItems: (input: { listPublicId: string; titles: Array<string> }) => Promise<void>;
  renameItem: (input: { itemId: string; title: string }) => Promise<void>;
  setItemNotes: (input: { itemId: string; notes: string }) => Promise<void>;
  deleteItem: (input: { itemId: string }) => Promise<void>;
  completeItem: (input: { itemId: string }) => Promise<void>;
  uncompleteItem: (input: { itemId: string }) => Promise<void>;
  reorderItem: (input: { itemId: string; targetIndex: number }) => Promise<void>;
  clearCompleted: (input: { listPublicId: string }) => Promise<void>;

  createProperty: (input: {
    listPublicId: string;
    name: string;
    type: VisibleListProperty['type'];
    options?: Array<PropertyOption>;
  }) => Promise<void>;
  updateProperty: (input: { propertyId: string; name: string; options?: Array<PropertyOption> }) => Promise<void>;
  reorderProperty: (input: { propertyId: string; targetIndex: number }) => Promise<void>;
  removeProperty: (input: { propertyId: string }) => Promise<void>;
  setPropertyCategorisation: (input: { propertyId: string; instruction: string }) => Promise<void>;
  clearPropertyCategorisation: (input: { propertyId: string }) => Promise<void>;
  autoCategoriseUnassigned: (input: { listPublicId: string }) => Promise<AutoCategorisationResult>;
  setPropertyValue: (input: { itemId: string; propertyId: string; value: ListItemPropertyValueInput }) => Promise<void>;
  clearPropertyValue: (input: { itemId: string; propertyId: string }) => Promise<void>;
};

/** What the Lists screen reads and writes through, over the live backend or local sample data. */
export type ListStore = ListCommands & {
  /** Undefined while loading. */
  lists: Array<VisibleList> | undefined;
  /** The open list: undefined while loading, null when it was deleted or is no longer shared with this person. */
  selected: VisibleListItemsResult | null | undefined;
  defaultList: DefaultList | null;
  activeGroupingPropertyId: string | null;
};
