import { describe, expect, it } from 'vitest';

import { readConnectionViewForUser } from '../paprika/model';
import { setDefaultListForUser } from './botModel';
import { setActiveGroupingPropertyForUser } from './groupingPreferences';
import { readVisibleListItemsByPublicId, requireEditableItem, requireEditableProperty } from './items';
import { reorderListForUser } from './orderPreferences';
import { readWidgetSnapshot } from './widget';

// Household members: the owner of the personal list, and a different signed-in member.
const owner = 'user_owner';
const other = 'user_other';

type Row = Record<string, unknown> & { _id: string };

const tables: Record<string, Row[]> = {
  lists: [
    {
      _id: 'row_personal',
      publicId: 'list_personal',
      visibility: 'personal',
      createdByUserId: owner,
      name: 'Private',
      slug: 'private'
    },
    {
      _id: 'row_shared',
      publicId: 'list_shared',
      visibility: 'shared',
      createdByUserId: owner,
      name: 'Shared',
      slug: 'shared'
    }
  ],
  listItems: [
    { _id: 'item_personal', listId: 'row_personal', title: 'Secret', sortOrder: 0, createdAt: 1, updatedAt: 1 },
    { _id: 'item_shared', listId: 'row_shared', title: 'Milk', sortOrder: 0, createdAt: 1, updatedAt: 1 }
  ],
  listProperties: [
    { _id: 'prop_personal', listId: 'row_personal', name: 'Tag', type: 'text', sortOrder: 0 },
    { _id: 'prop_shared', listId: 'row_shared', name: 'Tag', type: 'text', sortOrder: 0 }
  ],
  paprikaConnections: [
    {
      _id: 'paprika_owner',
      userId: owner,
      token: 'secret-token',
      status: 'connected',
      groceryLists: [{ uid: 'P1', name: 'Owner list' }]
    }
  ]
};

function createCtx(userId: string) {
  const writes: string[] = [];
  const ctx = {
    auth: { getUserIdentity: async () => ({ subject: userId }) },
    db: {
      get: async (id: string) =>
        Object.values(tables)
          .flat()
          .find((row) => row._id === id) ?? null,
      insert: async (table: string) => {
        writes.push(`insert ${table}`);
        return 'new';
      },
      patch: async (id: string) => {
        writes.push(`patch ${id}`);
      },
      delete: async (id: string) => {
        writes.push(`delete ${id}`);
      },
      query: (table: string) => ({
        withIndex: (_index: string, apply: (q: { eq: (field: string, value: unknown) => unknown }) => void) => {
          const eqs: Record<string, unknown> = {};
          const builder = {
            eq: (field: string, value: unknown) => {
              eqs[field] = value;
              return builder;
            }
          };
          apply(builder);
          const matches = (row: Row) => Object.entries(eqs).every(([field, value]) => row[field] === value);
          const rows = () => (tables[table] ?? []).filter(matches);
          return { unique: async () => rows()[0] ?? null, collect: async () => rows() };
        }
      })
    }
  };
  return { ctx: ctx as never, writes };
}

describe('another household member and a personal list', () => {
  it('cannot read the list, its items or its widget snapshot', async () => {
    const { ctx } = createCtx(other);
    expect(await readVisibleListItemsByPublicId(ctx, { publicId: 'list_personal' })).toBeNull();
    expect(await readWidgetSnapshot(ctx, { publicId: 'list_personal' })).toBeNull();
  });

  it('cannot edit its items or properties, even by passing their ids', async () => {
    const { ctx, writes } = createCtx(other);
    await expect(requireEditableItem(ctx, 'item_personal' as never)).rejects.toThrow('List unavailable');
    await expect(requireEditableProperty(ctx, 'prop_personal' as never)).rejects.toThrow('List unavailable');
    expect(writes).toEqual([]);
  });

  it('cannot set it as a default list, group it or reorder it', async () => {
    const { ctx, writes } = createCtx(other);
    await expect(
      setDefaultListForUser(ctx as never, { currentUserId: other, publicId: 'list_personal' })
    ).rejects.toThrow('List unavailable');
    await expect(
      setActiveGroupingPropertyForUser(ctx, {
        currentUserId: other,
        listPublicId: 'list_personal',
        propertyId: 'prop_personal' as never
      })
    ).rejects.toThrow('List unavailable');
    await expect(
      reorderListForUser(ctx, { currentUserId: other, publicId: 'list_personal', targetIndex: 0 })
    ).rejects.toThrow('List unavailable');
    expect(writes).toEqual([]);
  });

  it('can still edit a shared list, but not group it by a property of another list', async () => {
    const { ctx } = createCtx(other);
    await expect(requireEditableItem(ctx, 'item_shared' as never)).resolves.toBeTruthy();
    await expect(
      setActiveGroupingPropertyForUser(ctx, {
        currentUserId: other,
        listPublicId: 'list_shared',
        propertyId: 'prop_personal' as never
      })
    ).rejects.toThrow('List property unavailable');
  });

  it('lets the owner through', async () => {
    const { ctx } = createCtx(owner);
    await expect(requireEditableItem(ctx, 'item_personal' as never)).resolves.toBeTruthy();
  });
});

describe('another household member and a Paprika connection', () => {
  it('sees no connection, and the owner view never carries the token', async () => {
    const { ctx: otherCtx } = createCtx(other);
    expect(await readConnectionViewForUser(otherCtx, other)).toBeNull();

    const { ctx: ownerCtx } = createCtx(owner);
    const view = await readConnectionViewForUser(ownerCtx, owner);
    expect(view?.status).toBe('connected');
    expect(JSON.stringify(view)).not.toContain('secret-token');
  });
});
