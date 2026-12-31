import { useQuery } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { QuickAddForm } from '@/components/quick-add-form'
import { RenameDialog } from '@/components/rename-dialog'
import { TodoDialog } from '@/components/todo-dialog'
import { TodoRow } from '@/components/todo-row'
import { Button } from '@/components/ui/button'
import { useToggleTodo } from '@/hooks/use-toggle-todo'
import { useToday } from '@/hooks/use-today'
import { CHANGE_ERROR } from '@/lib/messages'
import { newRow } from '@/lib/new-row'
import { dueTodos, NO_SCHEDULE, splitTodos, type Todo } from '@/lib/todo-lists'
import { todoListsQuery, useChangeTodos } from '@/lib/todos'

export function TodoListPage() {
  const { id } = useParams()
  const lists = useQuery(todoListsQuery)
  const change = useChangeTodos()
  const today = useToday()
  const { toggle, isHeld, show } = useToggleTodo(change.mutate, today)
  const navigate = useNavigate()
  const [editingList, setEditingList] = useState(false)
  const [openId, setOpenId] = useState<string>()

  const list = lists.data?.find((list) => list.id === id)
  if (!list) {
    return (
      <>
        <PageHeader title="Todos" backTo="/todos" />
        {lists.data ? (
          <p className="text-muted-foreground">Diese Liste gibt es nicht mehr.</p>
        ) : (
          <QueryStatus queries={[lists]} />
        )}
      </>
    )
  }

  const { open: allOpen, done } = splitTodos(show(list.todos))
  const due = dueTodos(allOpen, today)
  const open = [...due, ...allOpen.filter((todo) => !due.includes(todo))]
  const openTodo = list.todos.find((todo) => todo.id === openId)

  const renderTodo = (todo: Todo) => (
    <TodoRow
      key={todo.id}
      todo={todo}
      today={today}
      leaving={isHeld(todo.id)}
      onToggle={() => toggle(todo, list.todos)}
    >
      <Button
        variant="ghost"
        aria-label={`${todo.title} bearbeiten`}
        className="size-11 text-muted-foreground"
        onClick={() => setOpenId(todo.id)}
      >
        <Ellipsis aria-hidden />
      </Button>
    </TodoRow>
  )

  return (
    <>
      <PageHeader
        title={list.name}
        backTo="/todos"
        action={
          <Button
            variant="ghost"
            aria-label="Liste bearbeiten"
            className="size-11 text-muted-foreground"
            onClick={() => setEditingList(true)}
          >
            <Ellipsis aria-hidden />
          </Button>
        }
      />
      <QuickAddForm
        label="Todo hinzufügen"
        placeholder="Neues Todo"
        onAdd={(title) =>
          change.mutate({
            type: 'add',
            todo: { ...newRow(), ...NO_SCHEDULE, list_id: list.id, title, done_at: null },
          })
        }
      />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {open.length === 0 && (
        <p className="py-6 text-center text-muted-foreground">
          {done.length > 0 ? 'Alles erledigt.' : 'Die Liste ist leer.'}
        </p>
      )}
      <div className="grid gap-5">
        {open.length > 0 && (
          <ul className="divide-y rounded-xl border bg-card">{open.map(renderTodo)}</ul>
        )}
        {done.length > 0 && (
          <section>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-sm font-bold text-muted-foreground">Erledigt</h2>
              <Button
                variant="ghost"
                className="h-10 text-destructive"
                onClick={() => change.mutate({ type: 'delete', ids: done.map((todo) => todo.id) })}
              >
                Erledigte löschen
              </Button>
            </div>
            <ul className="divide-y rounded-xl border">{done.map(renderTodo)}</ul>
          </section>
        )}
      </div>
      {editingList && (
        <RenameDialog
          title="Liste bearbeiten"
          label="Name"
          name={list.name}
          onSave={(name) => change.mutate({ type: 'rename-list', id: list.id, name })}
          onClose={() => setEditingList(false)}
        >
          <DeleteButton
            title="Liste löschen?"
            description={`„${list.name}“ wird mit allen Todos für alle im Haushalt gelöscht.`}
            onConfirm={() => {
              change.mutate({ type: 'delete-list', id: list.id })
              void navigate('/todos', { replace: true })
            }}
          />
        </RenameDialog>
      )}
      {openTodo && (
        <TodoDialog
          key={openTodo.id}
          todo={openTodo}
          onChange={change.mutate}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </>
  )
}
