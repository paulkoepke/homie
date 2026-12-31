import { formatTime } from '@/lib/agenda'
import { addDays, formatDay, nextInRhythm, repeatLabels, type RepeatUnit } from '@/lib/dates'
import type { Row } from '@/lib/row'

export type Todo = Row<'todos'>
export type TodoList = Row<'todo_lists'> & { todos: Todo[] }

/** When a todo is due and how it comes back. */
export type TodoSchedule = Pick<
  Todo,
  'due_date' | 'due_time' | 'repeat_every' | 'repeat_unit' | 'repeat_start'
>

export const NO_SCHEDULE: TodoSchedule = {
  due_date: null,
  due_time: null,
  repeat_every: null,
  repeat_unit: null,
  repeat_start: null,
}

/** A change to the todo lists that can be stored and sent later. */
export type TodoChange =
  | { type: 'add-list'; list: Row<'todo_lists'> }
  | { type: 'rename-list'; id: string; name: string }
  | { type: 'delete-list'; id: string }
  | { type: 'add'; todo: Todo }
  | { type: 'edit'; id: string; values: TodoSchedule & Pick<Todo, 'title'> }
  | { type: 'check'; id: string; doneAt: string | null }
  /** A repeating todo was done and is due again. */
  | { type: 'repeat'; id: string; dueDate: string }
  | { type: 'delete'; ids: string[] }

/** Applying a change twice gives the same result as applying it once. */
export function applyTodoChange(lists: TodoList[], change: TodoChange): TodoList[] {
  const updateTodos = (update: (todos: Todo[]) => Todo[]) =>
    lists.map((list) => ({ ...list, todos: update(list.todos) }))
  const updateTodo = (id: string, values: Partial<Todo>) =>
    updateTodos((todos) => todos.map((todo) => (todo.id === id ? { ...todo, ...values } : todo)))

  switch (change.type) {
    case 'add-list':
      return lists.some((list) => list.id === change.list.id)
        ? lists
        : [...lists, { ...change.list, todos: [] }]
    case 'rename-list':
      return lists.map((list) => (list.id === change.id ? { ...list, name: change.name } : list))
    case 'delete-list':
      return lists.filter((list) => list.id !== change.id)
    case 'add':
      return lists.map((list) =>
        list.id === change.todo.list_id && !list.todos.some((todo) => todo.id === change.todo.id)
          ? { ...list, todos: [...list.todos, change.todo] }
          : list,
      )
    case 'edit':
      return updateTodo(change.id, change.values)
    case 'check':
      return updateTodo(change.id, { done_at: change.doneAt })
    case 'repeat':
      return updateTodo(change.id, { due_date: change.dueDate })
    case 'delete':
      return updateTodos((todos) => todos.filter((todo) => !change.ids.includes(todo.id)))
  }
}

/** Open todos in the order they were added, done ones with the latest first. */
export function splitTodos(todos: Todo[]) {
  return {
    open: todos.filter((todo) => !todo.done_at),
    done: todos
      .filter((todo) => todo.done_at)
      .sort((a, b) => b.done_at!.localeCompare(a.done_at!)),
  }
}

/** Whether nothing is left once this one is done. */
export const isLastOpen = (todos: Todo[], todo: Todo) =>
  !todo.done_at && todos.every(({ id, done_at }) => id === todo.id || done_at)

/** Open todos that are due today or earlier, the longest due first. */
export function dueTodos(todos: Todo[], today: string): Todo[] {
  // Those without a time come first, as with appointments.
  const due = ({ due_date, due_time }: Todo) => `${due_date} ${due_time ?? ''}`
  return todos
    .filter((todo) => !todo.done_at && todo.due_date && todo.due_date <= today)
    .sort((a, b) => due(a).localeCompare(due(b)))
}

/** The first day of the rhythm after both today and the current due date. */
export function nextDueDate(
  start: string,
  every: number,
  unit: RepeatUnit,
  dueDate: string,
  today: string,
): string {
  const after = dueDate > today ? dueDate : today
  return nextInRhythm(start, every, unit, addDays(after, 1))
}

/** Ticks a todo off or back on. A repeating one stays open and moves to its next date. */
export function toggleChange(todo: Todo, today: string, now = new Date()): TodoChange {
  const { id, done_at, due_date, repeat_every, repeat_unit, repeat_start } = todo
  if (done_at) return { type: 'check', id, doneAt: null }
  if (due_date && repeat_every && repeat_unit && repeat_start) {
    const dueDate = nextDueDate(repeat_start, repeat_every, repeat_unit, due_date, today)
    return { type: 'repeat', id, dueDate }
  }
  return { type: 'check', id, doneAt: now.toISOString() }
}

/** "Morgen, 18:30 Uhr, alle 2 Wochen". Empty without a date. */
export function formatSchedule(todo: Todo, today: string): string {
  const { due_date, due_time, repeat_every, repeat_unit } = todo
  if (!due_date) return ''
  const day = formatDay(due_date, today, {
    day: 'numeric',
    month: 'long',
    year: due_date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  })
  const [one, many] = repeat_unit ? repeatLabels[repeat_unit] : []
  return [
    due_date < today ? `Fällig seit ${day}` : day,
    due_time && formatTime(due_time),
    repeat_every && (repeat_every === 1 ? one?.toLowerCase() : `alle ${repeat_every} ${many}`),
  ]
    .filter(Boolean)
    .join(', ')
}
