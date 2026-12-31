import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { ErrorText } from '@/components/error-text'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { QuickAddForm } from '@/components/quick-add-form'
import { CHANGE_ERROR } from '@/lib/messages'
import { newRow } from '@/lib/new-row'
import { splitTodos, type TodoList } from '@/lib/todo-lists'
import { todoListsQuery, useChangeTodos } from '@/lib/todos'

export function TodoListsPage() {
  const lists = useQuery(todoListsQuery)
  const change = useChangeTodos()
  const navigate = useNavigate()

  function addList(name: string) {
    const list = { ...newRow(), name }
    change.mutate({ type: 'add-list', list })
    void navigate(`/todos/${list.id}`)
  }

  return (
    <>
      <PageHeader title="Todos" />
      {!lists.data ? (
        <QueryStatus queries={[lists]} />
      ) : (
        <>
          <QuickAddForm
            label="Neue Liste"
            placeholder="Neue Liste, z. B. Haushalt"
            onAdd={addList}
          />
          {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
          {lists.data.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">Noch keine Listen vorhanden.</p>
          ) : (
            <ul className="divide-y rounded-xl border bg-card">
              {lists.data.map((list) => (
                <li key={list.id}>
                  <Link
                    to={`/todos/${list.id}`}
                    className="flex min-h-14 items-center gap-3 py-2 pr-3 pl-4"
                  >
                    <span className="min-w-0 flex-1 font-heading text-lg font-medium break-words">
                      {list.name}
                    </span>
                    <span className="shrink-0 text-sm text-muted-foreground">{summary(list)}</span>
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}

function summary({ todos }: TodoList): string {
  if (todos.length === 0) return 'Leer'
  const { open } = splitTodos(todos)
  return open.length === 0 ? 'Alles erledigt' : `${open.length} offen`
}
