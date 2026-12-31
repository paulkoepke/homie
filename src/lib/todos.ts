import { queryOptions, useMutation } from '@tanstack/react-query'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { supabase } from '@/lib/supabase'
import { applyTodoChange, type TodoChange, type TodoList } from '@/lib/todo-lists'

export const TODOS_KEY = ['todos']

/** All lists with their todos. */
export const todoListsQuery = queryOptions({
  queryKey: TODOS_KEY,
  queryFn: async (): Promise<TodoList[]> => {
    const { data } = await supabase
      .from('todo_lists')
      .select('*, todos (*)')
      .order('created_at')
      .order('created_at', { referencedTable: 'todos' })
      .throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<TodoChange>(TODOS_KEY).reduce(applyTodoChange, data)
  },
})

async function sendChange(change: TodoChange): Promise<void> {
  const lists = supabase.from('todo_lists')
  const todos = supabase.from('todos')
  // Ignoring duplicates makes it safe to send a change twice.
  const ignoreDuplicates = { onConflict: 'id', ignoreDuplicates: true }
  switch (change.type) {
    case 'add-list':
      await lists.upsert(change.list, ignoreDuplicates).throwOnError()
      break
    case 'rename-list':
      await lists.update({ name: change.name }).eq('id', change.id).throwOnError()
      break
    case 'delete-list':
      await lists.delete().eq('id', change.id).throwOnError()
      break
    case 'add':
      await todos.upsert(change.todo, ignoreDuplicates).throwOnError()
      break
    case 'edit':
      await todos.update(change.values).eq('id', change.id).throwOnError()
      break
    case 'check':
      await todos.update({ done_at: change.doneAt }).eq('id', change.id).throwOnError()
      break
    case 'repeat':
      await todos.update({ due_date: change.dueDate }).eq('id', change.id).throwOnError()
      break
    case 'delete':
      await todos.delete().in('id', change.ids).throwOnError()
      break
  }
}

registerOfflineChanges({ key: TODOS_KEY, applyChange: applyTodoChange, sendChange })

/** Changes the todo lists. Shows at once and is sent when there is a connection. */
export function useChangeTodos() {
  return useMutation<void, Error, TodoChange>({ mutationKey: TODOS_KEY })
}
