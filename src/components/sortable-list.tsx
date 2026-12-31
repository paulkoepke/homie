import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface SortableItem {
  id: string
  /** Names the item for screen readers. */
  name: string
  content: ReactNode
}

interface SortableListProps {
  items: SortableItem[]
  /** Gets all ids in the new order. */
  onReorder: (ids: string[]) => void
}

/** Cards that can be dragged into another order. */
export function SortableList({ items, onReorder }: SortableListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const ids = items.map(({ id }) => id)

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    onReorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="grid gap-2">
          {items.map((item) => (
            <SortableCard key={item.id} {...item} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

function SortableCard({ id, name, content }: SortableItem) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'flex items-center justify-between rounded-xl border bg-card pl-4',
        isDragging && 'relative z-10 shadow-lg',
      )}
    >
      {content}
      {/* Only the handle drags, so that the page can still be scrolled. */}
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`${name} verschieben`}
        className="grid size-12 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground"
      >
        <GripVertical aria-hidden className="size-5" />
      </button>
    </li>
  )
}
