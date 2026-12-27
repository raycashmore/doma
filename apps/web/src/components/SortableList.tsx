import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { SortableRow } from './SortableRow';
import type { Announcements, DragEndEvent, Modifier, UniqueIdentifier } from '@dnd-kit/core';
import type { ReactNode } from 'react';

type SortableListProps<TItem> = {
  label: string;
  className: string;
  items: Array<TItem>;
  getId: (item: TItem) => string;
  getName: (item: TItem) => string;
  /** Called once per drop that changes the order. The caller must show the new order straight away. */
  onMove: (id: string, targetIndex: number) => void;
  renderItem: (item: TItem) => ReactNode;
};

const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

const instructions =
  'To move an item, press space or enter on its handle, use the arrow keys, then press space or enter to drop it. Press escape to cancel.';

/** A list reordered by mouse, touch or keyboard through the `DragHandle` in each row. */
export function SortableList<TItem>({
  label,
  className,
  items,
  getId,
  getName,
  onMove,
  renderItem
}: SortableListProps<TItem>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 3 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const ids = items.map(getId);

  function describe(id: UniqueIdentifier) {
    const item = items.find((entry) => getId(entry) === id);
    return item ? getName(item) : 'Item';
  }

  function position(id: UniqueIdentifier) {
    return `position ${ids.indexOf(String(id)) + 1} of ${ids.length}`;
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${describe(active.id)}, ${position(active.id)}.`,
    onDragOver: ({ active, over }) => {
      if (!over) return undefined;
      // This also fires as soon as an item is picked up, in place of the message above.
      if (over.id === active.id) return `${describe(active.id)} is where it started, ${position(active.id)}.`;
      return `${describe(active.id)} moved to ${position(over.id)}.`;
    },
    onDragEnd: ({ active, over }) =>
      over ? `${describe(active.id)} dropped at ${position(over.id)}.` : `${describe(active.id)} was not moved.`,
    onDragCancel: ({ active }) => `Move cancelled. ${describe(active.id)} is back at ${position(active.id)}.`
  };

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const targetIndex = ids.indexOf(String(over.id));
    if (targetIndex >= 0) onMove(String(active.id), targetIndex);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[verticalOnly]}
      autoScroll={{ threshold: { x: 0, y: 0.2 } }}
      accessibility={{ announcements, screenReaderInstructions: { draggable: instructions } }}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul aria-label={label} className={className}>
          {items.map((item) => (
            <SortableRow key={getId(item)} id={getId(item)} name={getName(item)}>
              {renderItem(item)}
            </SortableRow>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
