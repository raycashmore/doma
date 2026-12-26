export type VisibleList = {
  _id: string;
  publicId: string;
  slug: string;
  name: string;
  visibility: 'personal' | 'shared';
  createdByUserId: string;
};

export type VisibleListItem = {
  _id: string;
  listId: string;
  title: string;
  notes?: string;
  sortOrder: number;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
  propertyValues: Array<VisibleListItemPropertyValue>;
};

export type VisibleListProperty = {
  _id: string;
  listId: string;
  name: string;
  type: 'text' | 'number' | 'date' | 'select' | 'checkbox';
  sortOrder: number;
  options?: Array<{ id: string; label: string }>;
  categorisationInstruction?: string;
};

export type VisibleListItemPropertyValue = {
  _id: string;
  listItemId: string;
  listPropertyId: string;
  textValue?: string;
  numberValue?: number;
  dateValue?: number;
  selectOptionId?: string;
  checkboxValue?: boolean;
};

export type VisibleListItemsResult = {
  list: VisibleList;
  properties: Array<VisibleListProperty>;
  activeItems: Array<VisibleListItem>;
  completedItems: Array<VisibleListItem>;
};
