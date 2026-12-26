import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ListStore } from '../store/listStore';
import { createSampleStore, renderLists } from '@/test/renderLists';

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const rejected = () => Promise.reject(new Error('Server Error'));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

function groupBy(label: string) {
  const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Group active items by' });
  const option = within(select).getByRole<HTMLOptionElement>('option', { name: label });
  fireEvent.change(select, { target: { value: option.value } });
  return select;
}

describe('opening lists', () => {
  it('opens the last list used here from the start page', async () => {
    localStorage.setItem('doma.lists.lastPublicId', 'home-reset');
    const { router } = renderLists({ path: '/lists' });
    await button('Open details for Fold laundry');
    expect(router.state.location.pathname).toBe('/lists/l/home-reset/home-reset');
  });

  it('opens the first list when the last one is gone', async () => {
    localStorage.setItem('doma.lists.lastPublicId', 'deleted-list');
    const { router } = renderLists({ path: '/lists' });
    await button('Open details for Milk');
    expect(router.state.location.pathname).toBe('/lists/l/weekly-shop/weekly-shop');
  });

  it('corrects an out-of-date name in a link and keeps the rest of it', async () => {
    const { router } = renderLists({ path: '/lists/l/weekly-shop/old-name?from=telegram#notes' });
    await waitFor(() =>
      expect(router.state.location.href).toBe('/lists/l/weekly-shop/weekly-shop?from=telegram#notes')
    );
  });

  it('hides a list that is no longer available and still offers the others', async () => {
    renderLists({ path: '/lists/l/deleted-list/old' });
    expect(await screen.findByText('This list is unavailable')).toBeTruthy();
    expect(screen.queryByText('Milk')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Shared' }));
    fireEvent.click(screen.getByRole('link', { name: 'Open Weekly shop list' }));
    expect(await button('Open details for Milk')).toBeTruthy();
  });

  it('keeps the sidebar while the next list loads', async () => {
    renderLists({ overrides: { selected: undefined } });
    expect(await screen.findByText('Loading list…')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open Weekly shop list' })).toBeTruthy();
  });

  it('offers to create a list when there are none', async () => {
    renderLists({ path: '/lists', overrides: { lists: [] } });
    fireEvent.click(await button('Create list'));
    expect(screen.getByRole('dialog', { name: 'New list' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'List name' }));
  });
});

describe('managing lists', () => {
  it('creates a list and opens it', async () => {
    const { router } = renderLists();
    fireEvent.click(await button('New list'));
    fireEvent.change(screen.getByRole('textbox', { name: 'List name' }), { target: { value: 'Camping trip' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create list' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/\/camping-trip$/));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the typed name when a list cannot be created', async () => {
    const store = createSampleStore();
    vi.spyOn(store, 'createList').mockImplementation(rejected);
    renderLists({ store });
    fireEvent.click(await button('New list'));
    const name = screen.getByRole<HTMLInputElement>('textbox', { name: 'List name' });
    fireEvent.change(name, { target: { value: 'Camping trip' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create list' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Unable to create list.');
    expect(name.value).toBe('Camping trip');
  });

  it('renames the open list and updates its address', async () => {
    const { router } = renderLists();
    fireEvent.click(await button('List actions for Weekly shop'));
    fireEvent.click(await button('Rename'));
    fireEvent.change(screen.getByRole('textbox', { name: 'List name' }), { target: { value: 'Big shop' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/lists/l/weekly-shop/big-shop'));
  });

  it('stays on the open list when another one is deleted', async () => {
    const { router } = renderLists();
    fireEvent.click(await button('List actions for Birthday dinner'));
    fireEvent.click(await button('Delete'));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Open Birthday dinner list' })).toBeNull());
    expect(router.state.location.pathname).toBe('/lists/l/weekly-shop/weekly-shop');
  });

  it('opens another list after deleting the open one', async () => {
    const { router } = renderLists();
    fireEvent.click(await button('List settings'));
    fireEvent.click(await button('Delete list'));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Delete list' })).getByRole('button', { name: 'Delete' })
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/lists/l/home-reset/home-reset'));
  });
});

describe('items', () => {
  it('adds an item above the others and clears the field at once', async () => {
    renderLists();
    const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Add an item' });
    fireEvent.change(field, { target: { value: 'Eggs' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(field.value).toBe('');
    await button('Open details for Eggs');
    const titles = within(screen.getByRole('list', { name: 'Active items' })).getAllByRole('button', {
      name: /^Open details/
    });
    expect(titles[0]?.textContent).toBe('Eggs');
  });

  it('adds an item for each comma, in the order typed', async () => {
    renderLists();
    const field = await screen.findByRole('textbox', { name: 'Add an item' });
    fireEvent.change(field, { target: { value: 'Eggs, Flour' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await button('Open details for Eggs');
    const titles = within(screen.getByRole('list', { name: 'Active items' })).getAllByRole('button', {
      name: /^Open details/
    });
    expect(titles.slice(0, 2).map((title) => title.textContent)).toEqual(['Eggs', 'Flour']);
  });

  it('puts the text back when an item cannot be added', async () => {
    const store = createSampleStore();
    vi.spyOn(store, 'createItems').mockImplementation(rejected);
    renderLists({ store });
    const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Add an item' });
    fireEvent.change(field, { target: { value: '1. Eggs 2. Flour' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Unable to add Eggs, Flour');
    expect(field.value).toBe('1. Eggs 2. Flour');
  });

  it('does not overwrite the next item being typed when an earlier one fails', async () => {
    const save = deferred<void>();
    const store = createSampleStore();
    vi.spyOn(store, 'createItems').mockImplementation(() => save.promise.then(rejected));
    renderLists({ store });
    const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Add an item' });
    fireEvent.change(field, { target: { value: 'Eggs' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.change(field, { target: { value: 'Flour' } });
    save.resolve();
    expect((await screen.findByRole('alert')).textContent).toContain('Unable to add Eggs');
    expect(field.value).toBe('Flour');
  });

  it('names every item when several adds fail together', async () => {
    const save = deferred<void>();
    const store = createSampleStore();
    vi.spyOn(store, 'createItems').mockImplementation(() => save.promise.then(rejected));
    renderLists({ store });
    const field = await screen.findByRole('textbox', { name: 'Add an item' });
    for (const title of ['Eggs', 'Flour']) {
      fireEvent.change(field, { target: { value: title } });
      fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    }
    save.resolve();
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Eggs.*Flour/));
  });

  it('reports a failed add after a list of the same name has been opened, and drops older errors', async () => {
    const save = deferred<void>();
    const store = createSampleStore();
    await store.renameList({ publicId: 'home-reset', name: 'Weekly shop' });
    vi.spyOn(store, 'completeItem').mockImplementation(rejected);
    vi.spyOn(store, 'createItems').mockImplementation(() => save.promise.then(rejected));
    renderLists({ store });
    fireEvent.click(await button('Mark Milk complete'));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Personal' }));
    fireEvent.click(screen.getByRole('link', { name: 'Open Weekly shop list' }));
    await button('Open details for Fold laundry');
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.change(screen.getByRole('textbox', { name: 'Add an item' }), { target: { value: 'Eggs' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.click(screen.getByRole('button', { name: 'Shared' }));
    fireEvent.click(screen.getByRole('link', { name: 'Open Weekly shop list' }));
    await button('Open details for Milk');
    save.resolve();
    expect((await screen.findByRole('alert')).textContent).toBe('Weekly shop: Unable to add Eggs. Try again.');
  });

  it('drops an error once its save succeeds, even while another save is still running', async () => {
    const store = createSampleStore();
    vi.spyOn(store, 'clearCompleted').mockImplementation(() => new Promise(() => {}));
    vi.spyOn(store, 'completeItem').mockImplementationOnce(rejected);
    renderLists({ store });
    fireEvent.click(await button('Clear completed items'));
    fireEvent.click(await button('Mark Milk complete'));
    await screen.findByRole('alert');
    fireEvent.click(await button('Mark Milk complete'));
    await button('Mark Milk active');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reviews a pasted list before adding it', async () => {
    renderLists();
    const field = await screen.findByRole('textbox', { name: 'Add an item' });
    fireEvent.paste(field, { clipboardData: { getData: () => 'Eggs\nFlour\nSugar' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Flour' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add 2 items' }));
    await button('Open details for Eggs');
    await button('Open details for Sugar');
    expect(screen.queryByRole('button', { name: 'Open details for Flour' })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('completes and reopens without opening details', async () => {
    renderLists();
    fireEvent.click(await button('Mark Milk complete'));
    fireEvent.click(await button('Mark Milk active'));
    expect(await button('Mark Milk complete')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says so when completing or deleting is rejected', async () => {
    const store = createSampleStore();
    vi.spyOn(store, 'completeItem').mockImplementation(rejected);
    vi.spyOn(store, 'deleteItem').mockImplementation(rejected);
    renderLists({ store });
    fireEvent.click(await button('Mark Milk complete'));
    expect((await screen.findByRole('alert')).textContent).toBe('Unable to update Milk.');
    fireEvent.click(await button('Delete Milk'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Unable to delete Milk.'));
    expect(screen.getByRole('button', { name: 'Open details for Milk' })).toBeTruthy();
  });

  it('shows only the latest failure when different saves are rejected', async () => {
    const store = createSampleStore();
    vi.spyOn(store, 'completeItem').mockImplementation(rejected);
    vi.spyOn(store, 'clearCompleted').mockImplementation(rejected);
    renderLists({ store });
    fireEvent.click(await button('Mark Milk complete'));
    expect((await screen.findByRole('alert')).textContent).toBe('Unable to update Milk.');
    fireEvent.click(await button('Clear completed items'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Unable to clear completed items.'));
  });
});

describe('item details', () => {
  it('saves notes on leaving the field and keeps them after a rejected save', async () => {
    const store = createSampleStore();
    const save = vi.spyOn(store, 'setItemNotes').mockImplementationOnce(rejected);
    renderLists({ store });
    fireEvent.click(await button('Open details for Milk'));
    const notes = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Notes' });

    fireEvent.change(notes, { target: { value: 'Two litres' } });
    fireEvent.blur(notes);
    expect((await screen.findByRole('alert')).textContent).toBe('Unable to save the notes for Milk.');
    expect(notes.value).toBe('Two litres');

    fireEvent.blur(notes);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(save).toHaveBeenCalledTimes(2);
    expect(notes.value).toBe('Two litres');
  });

  it.each([
    ['the close button', () => fireEvent.click(screen.getByRole('button', { name: 'Close item details' }))],
    ['escape', () => fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))]
  ])('closing with %s saves a note, and a later rejection says so and keeps the text', async (_, close) => {
    const save = deferred<void>();
    const store = createSampleStore();
    vi.spyOn(store, 'setItemNotes').mockImplementation(() => save.promise.then(rejected));
    renderLists({ store });
    fireEvent.click(await button('Open details for Milk'));
    const notes = screen.getByRole('textbox', { name: 'Notes' });
    notes.focus();
    fireEvent.change(notes, { target: { value: 'Two litres' } });
    close();
    expect(screen.queryByRole('dialog')).toBeNull();

    save.resolve();
    expect((await screen.findByRole('alert')).textContent).toBe('Unable to save the notes for Milk.');
    fireEvent.click(await button('Open details for Milk'));
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Notes' }).value).toBe('Two litres');
  });

  it('marks a rejected note as unsaved after its error has gone, until it is saved', async () => {
    const store = createSampleStore();
    vi.spyOn(store, 'setItemNotes').mockImplementationOnce(rejected);
    renderLists({ store });
    fireEvent.click(await button('Open details for Milk'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Notes' }), { target: { value: 'Two litres' } });
    fireEvent.blur(screen.getByRole('textbox', { name: 'Notes' }));
    await screen.findByRole('alert');
    fireEvent.click(await button('Close item details'));
    fireEvent.click(await button('Mark Bananas complete'));
    await button('Mark Bananas active');
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.click(await button('Open details for Milk'));
    expect(screen.getByText(/^Not saved yet/)).toBeTruthy();
    fireEvent.click(await button('Save notes'));
    await waitFor(() => expect(screen.queryByText(/^Not saved yet/)).toBeNull());
    const milk = store.getSnapshot().itemsByPublicId['weekly-shop'].activeItems.find((item) => item.title === 'Milk');
    expect(milk?.notes).toBe('Two litres');
  });

  it('restores the title instead of saving a blank one left in a closed panel', async () => {
    const store = createSampleStore();
    const rename = vi.spyOn(store, 'renameItem');
    renderLists({ store });
    fireEvent.click(await button('Open details for Milk'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Item title' }), { target: { value: ' ' } });
    fireEvent.click(await button('Close item details'));
    fireEvent.click(await button('Open details for Milk'));
    fireEvent.click(await button('Save title'));
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Item title' }).value).toBe('Milk');
    expect(rename).not.toHaveBeenCalled();
  });

  it('shows a rejected completion inside the open details', async () => {
    const store = createSampleStore();
    vi.spyOn(store, 'completeItem').mockImplementation(rejected);
    renderLists({ store });
    fireEvent.click(await button('Open details for Milk'));
    const details = within(screen.getByRole('dialog', { name: 'Item details' }));
    fireEvent.click(details.getByRole('button', { name: 'Complete' }));
    expect((await details.findByRole('alert')).textContent).toBe('Unable to update Milk.');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('ignores an emptied title', async () => {
    const store = createSampleStore();
    const save = vi.spyOn(store, 'renameItem');
    renderLists({ store });
    fireEvent.click(await button('Open details for Milk'));
    const title = screen.getByRole<HTMLInputElement>('textbox', { name: 'Item title' });
    fireEvent.change(title, { target: { value: ' ' } });
    fireEvent.blur(title);
    expect(title.value).toBe('Milk');
    expect(save).not.toHaveBeenCalled();
  });

  it('sets, changes and clears a property value', async () => {
    renderLists();
    fireEvent.click(await button('Open details for Bread'));
    const details = within(screen.getByRole('dialog', { name: 'Item details' }));
    fireEvent.click(details.getByRole('button', { name: 'Edit Aisle' }));
    fireEvent.change(details.getByRole('textbox', { name: 'Aisle' }), { target: { value: 'Bakery' } });
    fireEvent.click(details.getByRole('button', { name: 'Save' }));
    await details.findByRole('button', { name: 'Edit Aisle: Bakery' });
    fireEvent.click(details.getByRole('button', { name: 'Clear Aisle' }));
    expect(await details.findByRole('button', { name: 'Edit Aisle' })).toBeTruthy();
  });

  it('closes when the item is deleted elsewhere', async () => {
    const { store } = renderLists();
    fireEvent.click(await button('Open details for Milk'));
    await store.deleteItem({ itemId: 'preview-item-milk' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('grouping', () => {
  it('collapses one group, and only manual order can be dragged', async () => {
    renderLists();
    await button('Drag to reorder Milk');
    groupBy('Aisle');

    const dairy = await button(/^Dairy/);
    expect(screen.queryByRole('button', { name: 'Drag to reorder Milk' })).toBeNull();
    fireEvent.click(dairy);
    expect(dairy.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Mark Milk complete' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Mark Apples active' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Drag to reorder Apples' })).toBeNull();

    groupBy('Manual order');
    expect(await button('Drag to reorder Milk')).toBeTruthy();
  });

  it('keeps a group collapsed after visiting another list', async () => {
    renderLists();
    await button('Drag to reorder Milk');
    groupBy('Aisle');
    fireEvent.click(await button(/^Dairy/));
    fireEvent.click(screen.getByRole('button', { name: 'Personal' }));
    fireEvent.click(screen.getByRole('link', { name: 'Open Home reset list' }));
    await button('Open details for Fold laundry');
    fireEvent.click(screen.getByRole('button', { name: 'Shared' }));
    fireEvent.click(screen.getByRole('link', { name: 'Open Weekly shop list' }));
    expect((await button(/^Dairy/)).getAttribute('aria-expanded')).toBe('false');
  });

  it('uses manual order when the grouping property has been removed', async () => {
    renderLists({ overrides: { activeGroupingPropertyId: 'removed-property' } });
    expect(await button('Drag to reorder Milk')).toBeTruthy();
    expect(groupBy('Manual order').value).toBe('');
  });
});

describe('AI categorisation', () => {
  async function renderConfigured(autoCategoriseUnassigned: ListStore['autoCategoriseUnassigned']) {
    const store = createSampleStore();
    await store.setPropertyCategorisation({ propertyId: 'preview-property-priority', instruction: 'By urgency' });
    vi.spyOn(store, 'autoCategoriseUnassigned').mockImplementation(autoCategoriseUnassigned);
    renderLists({ store });
    fireEvent.click(await button('Auto categorise 2 unassigned items'));
  }

  it('shows progress, then groups by the property', async () => {
    const result = deferred<{ status: 'applied'; assignmentCount: number }>();
    await renderConfigured(() => result.promise);
    expect(await screen.findByText('Categorising items…')).toBeTruthy();
    result.resolve({ status: 'applied', assignmentCount: 2 });
    expect(await button(/^High/)).toBeTruthy();
  });

  it.each([
    [{ status: 'skipped', reason: 'missing_configuration' }, 'Configure AI categorisation in List settings first.'],
    [{ status: 'skipped', reason: 'invalid_response' }, 'AI returned an unusable categorisation. Try again.'],
    [
      { status: 'failed', reason: 'provider_out_of_credits' },
      'The AI account has run out of credits. Add credits to OpenAI, then try again.'
    ]
  ] as const)('explains %o', async (result, message) => {
    await renderConfigured(() => Promise.resolve(result));
    expect((await screen.findByRole('alert')).textContent).toBe(message);
  });
});

describe('list settings', () => {
  it('renames an option and saves the property', async () => {
    renderLists();
    fireEvent.click(await button('List settings'));
    fireEvent.click(await button('Edit Priority'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Option High' }), { target: { value: 'Urgent' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Property name' })).toBeNull());
    // Bananas keeps its value, now under the new label.
    expect(screen.getByText('Urgent')).toBeTruthy();
  });

  it('keeps an edited property open when the save is rejected', async () => {
    const store = createSampleStore();
    vi.spyOn(store, 'updateProperty').mockImplementation(rejected);
    renderLists({ store });
    fireEvent.click(await button('List settings'));
    fireEvent.click(await button('Edit Aisle'));
    const name = screen.getByRole<HTMLInputElement>('textbox', { name: 'Property name' });
    fireEvent.change(name, { target: { value: 'Section' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Unable to save property.');
    expect(name.value).toBe('Section');
  });

  it('creates one property when the form is submitted twice', async () => {
    const save = deferred<void>();
    const store = createSampleStore();
    const create = vi.spyOn(store, 'createProperty').mockImplementation(() => save.promise);
    renderLists({ store });
    fireEvent.click(await button('List settings'));
    fireEvent.click(await button('Add property'));
    fireEvent.change(screen.getByRole('textbox', { name: 'New property name' }), { target: { value: 'Shop' } });
    const submit = within(screen.getByRole('form', { name: 'Add property' })).getByRole('button', {
      name: 'Add property'
    });
    fireEvent.click(submit);
    fireEvent.click(submit);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('adds a select property and removes another after confirmation', async () => {
    renderLists();
    fireEvent.click(await button('List settings'));
    fireEvent.click(await button('Add property'));
    fireEvent.change(screen.getByRole('textbox', { name: 'New property name' }), { target: { value: 'Shop' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Property type' }), { target: { value: 'select' } });
    fireEvent.change(screen.getByRole('textbox', { name: /^Options/ }), { target: { value: 'Market, Bakery' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Add property' }));
    await button('Edit Shop');

    fireEvent.click(await button('Remove Aisle'));
    fireEvent.click(await button('Confirm remove'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Edit Aisle' })).toBeNull());
  });

  it('saves the default list and AI categorisation', async () => {
    const { store } = renderLists();
    fireEvent.click(await button('List settings'));
    const defaultList = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Default list' });
    fireEvent.change(defaultList, { target: { value: 'home-reset' } });
    await waitFor(() => expect(defaultList.value).toBe('home-reset'));

    fireEvent.change(screen.getByRole('combobox', { name: 'AI categorisation property' }), {
      target: { value: 'preview-property-priority' }
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'AI categorisation instruction' }), {
      target: { value: 'By urgency' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save AI categorisation' }));
    fireEvent.click(await button('Turn off AI categorisation'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Turn off AI categorisation' })).toBeNull());
    expect(store.getSnapshot().defaultList?.publicId).toBe('home-reset');
  });
});
