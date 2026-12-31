import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { ListArt } from '@/components/list-art'
import type { ListKind } from '@/lib/catalog'
import { groupItems, type ListItem, type ShoppingList } from '@/lib/list-items'
import { cn } from '@/lib/utils'

const backgrounds: Partial<Record<ListKind, string>> = {
  supermarket: 'bg-[#dbe8cb]',
  drugstore: 'bg-[#d5e4ee]',
  hardware_store: 'bg-[#f6e3c0]',
}

/** Opens a list. The default lists have a picture. */
export function ShoppingListCard({ list, items }: { list: ShoppingList; items: ListItem[] }) {
  // Counts lines as the list shows them, not every source of an ingredient.
  const open = groupItems(items.filter((item) => !item.checked_at)).length

  return (
    <Link
      to={`/lists/${list.id}`}
      className={cn(
        'relative flex items-center gap-3 overflow-hidden rounded-2xl py-3 pr-3 pl-4',
        list.is_default ? cn('min-h-22', backgrounds[list.kind]) : 'min-h-16 border bg-card',
      )}
    >
      {list.is_default && <ListArt kind={list.kind} />}
      <span className={cn('relative min-w-0 flex-1', list.is_default && 'pr-32')}>
        <span className="block font-heading text-lg leading-tight font-semibold break-words">
          {list.name}
        </span>
        {open > 0 ? (
          <span className="mt-1.5 inline-block rounded-full bg-primary px-2.5 py-0.5 text-sm font-semibold text-primary-foreground">
            {open} Artikel
          </span>
        ) : (
          <span className="mt-1 block text-sm text-muted-foreground">
            {items.length === 0 ? 'Leer' : 'Alles erledigt'}
          </span>
        )}
      </span>
      {!list.is_default && (
        <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      )}
    </Link>
  )
}
