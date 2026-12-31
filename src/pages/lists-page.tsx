import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ErrorText } from '@/components/error-text'
import { NewListDialog } from '@/components/new-list-dialog'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { ShoppingListCard } from '@/components/shopping-list-card'
import { Button } from '@/components/ui/button'
import { CHANGE_ERROR } from '@/lib/messages'
import { listItemsQuery, shoppingListsQuery, useChangeShoppingLists } from '@/lib/shopping'

/** All shopping lists. */
export function ListsPage() {
  const navigate = useNavigate()
  const lists = useQuery(shoppingListsQuery)
  const items = useQuery(listItemsQuery)
  const change = useChangeShoppingLists()
  const [adding, setAdding] = useState(false)

  return (
    <>
      <PageHeader
        title="Einkauf"
        action={
          lists.data && (
            <Button
              variant="ghost"
              aria-label="Neue Liste"
              className="size-11"
              onClick={() => setAdding(true)}
            >
              <Plus aria-hidden className="size-6" />
            </Button>
          )
        }
      />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {!lists.data || !items.data ? (
        <QueryStatus queries={[lists, items]} />
      ) : (
        <ul className="grid gap-3">
          {lists.data.map((list) => (
            <li key={list.id}>
              <ShoppingListCard
                list={list}
                items={items.data.filter((item) => item.list_id === list.id)}
              />
            </li>
          ))}
        </ul>
      )}
      {adding && (
        <NewListDialog
          onAdd={(list) => {
            change.mutate({ type: 'add', list })
            void navigate(`/lists/${list.id}`)
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  )
}
