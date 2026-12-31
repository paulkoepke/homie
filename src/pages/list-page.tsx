import { useQuery } from '@tanstack/react-query'
import { ArrowUpDown, Ellipsis } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { AddItemForm } from '@/components/add-item-form'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { ItemDialog } from '@/components/item-dialog'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { RenameDialog } from '@/components/rename-dialog'
import { Button } from '@/components/ui/button'
import { useLinger } from '@/hooks/use-linger'
import { categoriesQuery, hasSections, ingredientsQuery, isListKind } from '@/lib/catalog'
import { confetti } from '@/lib/effects'
import { arrangeList, type ItemGroup, type ListItem, type ShoppingList } from '@/lib/list-items'
import { CHANGE_ERROR } from '@/lib/messages'
import {
  listItemsQuery,
  shoppingListsQuery,
  useChangeList,
  useChangeShoppingLists,
} from '@/lib/shopping'
import { cn } from '@/lib/utils'

/** The items of one shopping list. */
export function ListPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const lists = useQuery(shoppingListsQuery)
  const items = useQuery(listItemsQuery)
  const changeLists = useChangeShoppingLists()
  const changeItems = useChangeList()
  const [editing, setEditing] = useState(false)

  // Links from before there could be several lists of a kind have the kind instead of the id.
  if (lists.data && isListKind(id)) {
    const list = lists.data.find((list) => list.is_default && list.kind === id)
    return <Navigate to={list ? `/lists/${list.id}` : '/lists'} replace />
  }
  const list = lists.data?.find((list) => list.id === id)
  if (!list) {
    return (
      <>
        <PageHeader title="Einkauf" backTo="/lists" />
        {lists.data ? (
          <p className="text-muted-foreground">Diese Liste gibt es nicht mehr.</p>
        ) : (
          <QueryStatus queries={[lists]} />
        )}
      </>
    )
  }

  function deleteList({ id }: ShoppingList) {
    // The database deletes the items as well, this is for the ones on the screen.
    const ids = items.data?.filter((item) => item.list_id === id).map((item) => item.id) ?? []
    if (ids.length > 0) changeItems.mutate({ type: 'delete', ids })
    changeLists.mutate({ type: 'delete', id })
    void navigate('/lists', { replace: true })
  }

  return (
    <>
      <PageHeader
        title={list.name}
        backTo="/lists"
        action={
          <>
            {hasSections(list.kind) && (
              <Button asChild variant="ghost" className="size-11 text-muted-foreground">
                <Link
                  to={`/categories/${list.kind}`}
                  state={{ backTo: `/lists/${list.id}` }}
                  aria-label="Abteilungen sortieren"
                >
                  <ArrowUpDown aria-hidden />
                </Link>
              </Button>
            )}
            {!list.is_default && (
              <Button
                variant="ghost"
                aria-label="Liste bearbeiten"
                className="size-11 text-muted-foreground"
                onClick={() => setEditing(true)}
              >
                <Ellipsis aria-hidden />
              </Button>
            )}
          </>
        }
      />
      {changeLists.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      <ShoppingListItems key={list.id} list={list} />
      {editing && (
        <RenameDialog
          title="Liste bearbeiten"
          label="Name"
          name={list.name}
          onSave={(name) => changeLists.mutate({ type: 'rename', id: list.id, name })}
          onClose={() => setEditing(false)}
        >
          <DeleteButton
            title="Liste löschen?"
            description={`„${list.name}“ wird mit allen Artikeln für alle im Haushalt gelöscht.`}
            onConfirm={() => deleteList(list)}
          />
        </RenameDialog>
      )}
    </>
  )
}

function ShoppingListItems({ list }: { list: ShoppingList }) {
  const items = useQuery(listItemsQuery)
  const allCategories = useQuery(categoriesQuery)
  const ingredients = useQuery(ingredientsQuery)
  const change = useChangeList()
  const { hold, isHeld, show } = useLinger<ListItem>()
  const [openKey, setOpenKey] = useState<string>()

  if (!items.data || !allCategories.data || !ingredients.data) {
    return <QueryStatus queries={[items, allCategories, ingredients]} />
  }

  const categories = allCategories.data.filter((category) => category.list === list.kind)
  const listItems = items.data.filter((item) => item.list_id === list.id)
  const { sections, done } = arrangeList(show(listItems), categories)
  const openGroup = [...sections.flatMap((section) => section.groups), ...done].find(
    (group) => group.key === openKey,
  )
  const ids = (groups: ItemGroup[]) => groups.flatMap((group) => group.items.map((item) => item.id))

  const isLeaving = (group: ItemGroup) => group.items.some(({ id }) => isHeld(id))

  function toggle(group: ItemGroup) {
    // Still shows the state before the last tap.
    if (isLeaving(group)) return
    if (!group.checkedAt) {
      hold(group.items)
      const checked = ids([group])
      if (listItems.every(({ id, checked_at }) => checked_at || checked.includes(id))) confetti()
    }
    change.mutate({
      type: 'check',
      ids: ids([group]),
      checkedAt: group.checkedAt ? null : new Date().toISOString(),
    })
  }

  const renderGroup = (group: ItemGroup) => (
    <ItemRow
      key={group.key}
      group={group}
      leaving={isLeaving(group)}
      onToggle={() => toggle(group)}
      onOpen={() => setOpenKey(group.key)}
    />
  )

  return (
    <>
      <AddItemForm
        list={list}
        categories={categories}
        ingredients={
          hasSections(list.kind)
            ? ingredients.data.filter((ingredient) =>
                categories.some((category) => category.id === ingredient.category_id),
              )
            : ingredients.data
        }
        onAdd={(item) => change.mutate({ type: 'add', items: [item] })}
      />
      {change.isError && (
        <ErrorText>{CHANGE_ERROR}</ErrorText>
      )}
      {sections.length === 0 && (
        <p className="py-6 text-center text-muted-foreground">
          {done.length > 0 ? 'Alles erledigt.' : 'Die Liste ist leer.'}
        </p>
      )}
      <div className="grid gap-5">
        {sections.map(({ category, groups }) => (
          <section key={category.id}>
            {hasSections(list.kind) && (
              <h2 className="mb-1 text-sm font-bold text-primary">{category.name}</h2>
            )}
            <ul className="divide-y rounded-xl border bg-card">{groups.map(renderGroup)}</ul>
          </section>
        ))}
        {done.length > 0 && (
          <section>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-sm font-bold text-muted-foreground">Erledigt</h2>
              <Button
                variant="ghost"
                className="h-10 text-destructive"
                onClick={() => change.mutate({ type: 'delete', ids: ids(done) })}
              >
                Erledigte löschen
              </Button>
            </div>
            <ul className="divide-y rounded-xl border">{done.map(renderGroup)}</ul>
          </section>
        )}
      </div>
      {openGroup && (
        <ItemDialog
          key={openGroup.key}
          group={openGroup}
          categories={categories}
          onChange={change.mutate}
          onClose={() => setOpenKey(undefined)}
          onDelete={() => {
            change.mutate({ type: 'delete', ids: ids([openGroup]) })
            setOpenKey(undefined)
          }}
        />
      )}
    </>
  )
}

interface ItemRowProps {
  group: ItemGroup
  /** Was checked just now and is about to leave. */
  leaving: boolean
  onToggle: () => void
  onOpen: () => void
}

function ItemRow({ group, leaving, onToggle, onOpen }: ItemRowProps) {
  const checked = group.checkedAt !== null
  return (
    <li className="flex items-center">
      <label className="flex min-h-13 min-w-0 flex-1 items-center gap-3 py-2 pl-3">
        <input
          type="checkbox"
          className={cn('size-5 shrink-0 accent-primary', leaving && 'animate-hop')}
          checked={checked || leaving}
          onChange={onToggle}
        />
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate', checked && 'text-muted-foreground line-through')}>
            <span className={cn(leaving && 'animate-strike')}>{group.name}</span>
          </span>
          {group.sources.length > 0 && !checked && (
            <span className="block truncate text-sm text-muted-foreground">
              für {group.sources.join(', ')}
            </span>
          )}
        </span>
        <span className="shrink-0 text-sm text-muted-foreground">{group.quantity}</span>
      </label>
      <Button
        variant="ghost"
        aria-label={`${group.name} bearbeiten`}
        className="size-11 text-muted-foreground"
        onClick={onOpen}
      >
        <Ellipsis aria-hidden />
      </Button>
    </li>
  )
}
