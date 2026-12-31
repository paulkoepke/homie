import { expect, it } from 'vitest'
import {
  applyTodoChange,
  dueTodos,
  formatSchedule,
  isLastOpen,
  nextDueDate,
  NO_SCHEDULE,
  splitTodos,
  type Todo,
  type TodoChange,
  type TodoList,
  toggleChange,
} from './todo-lists'

const created_at = '2027-01-01T00:00:00Z'
const todo = (id: string, change: Partial<Todo> = {}): Todo => ({
  id,
  list_id: 'home',
  title: id,
  done_at: null,
  created_at,
  ...NO_SCHEDULE,
  ...change,
})
const lists: TodoList[] = [
  { id: 'home', name: 'Haushalt', created_at, todos: [todo('a'), todo('b')] },
  { id: 'garden', name: 'Garten', created_at, todos: [] },
]

it('gives the same result when a change is applied twice', () => {
  const changes: TodoChange[] = [
    { type: 'add-list', list: { id: 'trip', name: 'Urlaub', created_at } },
    { type: 'rename-list', id: 'home', name: 'Wohnung' },
    { type: 'delete-list', id: 'home' },
    { type: 'add', todo: todo('c', { list_id: 'garden' }) },
    { type: 'edit', id: 'a', values: { ...NO_SCHEDULE, title: 'Fenster', due_date: '2027-01-04' } },
    { type: 'repeat', id: 'a', dueDate: '2027-02-01' },
    { type: 'check', id: 'a', doneAt: created_at },
    { type: 'delete', ids: ['a'] },
  ]
  for (const change of changes) {
    const once = applyTodoChange(lists, change)
    expect(once).not.toEqual(lists)
    expect(applyTodoChange(once, change)).toEqual(once)
  }
})

it('adds a todo only to its own list', () => {
  const [home, garden] = applyTodoChange(lists, {
    type: 'add',
    todo: todo('c', { list_id: 'garden' }),
  })
  expect(home.todos).toHaveLength(2)
  expect(garden.todos.map((todo) => todo.id)).toEqual(['c'])
})

it('can fill a list that was only just created', () => {
  const result = [
    { type: 'add-list', list: { id: 'trip', name: 'Urlaub', created_at } },
    { type: 'add', todo: todo('c', { list_id: 'trip' }) },
  ].reduce((lists, change) => applyTodoChange(lists, change as TodoChange), lists)
  expect(result[2].todos).toHaveLength(1)
})

it('shows the latest done todo first', () => {
  const { open, done } = splitTodos([
    todo('early', { done_at: '2027-01-02T00:00:00Z' }),
    todo('open'),
    todo('late', { done_at: '2027-01-03T00:00:00Z' }),
  ])
  expect(open.map((todo) => todo.id)).toEqual(['open'])
  expect(done.map((todo) => todo.id)).toEqual(['late', 'early'])
})

it.each([
  ['on time', '2027-01-01', 1, 'month', '2027-01-01', '2027-01-01', '2027-02-01'],
  ['late, in the same rhythm', '2027-01-01', 1, 'month', '2027-01-01', '2027-01-03', '2027-02-01'],
  ['early', '2027-01-10', 1, 'week', '2027-01-10', '2027-01-08', '2027-01-17'],
  ['after missing some', '2027-01-01', 2, 'day', '2027-01-01', '2027-01-06', '2027-01-07'],
  ['in a short month', '2027-01-31', 1, 'month', '2027-01-31', '2027-01-31', '2027-02-28'],
  ['after a short month', '2027-01-31', 1, 'month', '2027-02-28', '2027-02-28', '2027-03-31'],
  ['on a leap day', '2028-02-29', 1, 'year', '2028-02-29', '2028-02-29', '2029-02-28'],
] as const)('repeats %s', (_, start, every, unit, dueDate, today, next) => {
  expect(nextDueDate(start, every, unit, dueDate, today)).toBe(next)
})

it('moves a repeating todo instead of ticking it off', () => {
  const now = new Date(created_at)
  const repeat = { repeat_every: 1, repeat_unit: 'week', repeat_start: '2027-01-04' } as const
  const weekly = todo('a', { due_date: '2027-01-04', ...repeat })
  expect(toggleChange(weekly, '2027-01-04')).toEqual({ type: 'repeat', id: 'a', dueDate: '2027-01-11' })
  expect(toggleChange(todo('a'), '2027-01-04', now)).toEqual({
    type: 'check',
    id: 'a',
    doneAt: now.toISOString(),
  })
  expect(toggleChange(todo('a', { done_at: created_at }), '2027-01-04')).toMatchObject({ doneAt: null })
})

it('finds what is due, the longest first', () => {
  const todos = [
    todo('evening', { due_date: '2027-01-04', due_time: '18:00:00' }),
    todo('today', { due_date: '2027-01-04' }),
    todo('tomorrow', { due_date: '2027-01-05' }),
    todo('late', { due_date: '2026-12-30' }),
    todo('done', { due_date: '2027-01-04', done_at: created_at }),
    todo('undated'),
  ]
  expect(dueTodos(todos, '2027-01-04').map(({ id }) => id)).toEqual(['late', 'today', 'evening'])
})

it('describes when a todo is due', () => {
  const format = (change: Partial<Todo>) => formatSchedule(todo('a', change), '2027-01-04')
  expect(format({})).toBe('')
  expect(format({ due_date: '2027-01-05', due_time: '18:30:00' })).toBe('Morgen, 18:30 Uhr')
  expect(format({ due_date: '2026-12-30' })).toBe('Fällig seit 30. Dezember 2026')
  expect(format({ due_date: '2027-02-01', repeat_every: 1, repeat_unit: 'month' })).toBe('1. Februar, monatlich')
  expect(format({ due_date: '2027-01-04', repeat_every: 2, repeat_unit: 'week' })).toBe('Heute, alle 2 Wochen')
})

it('knows the last open todo', () => {
  const done = todo('done', { done_at: created_at })
  expect(isLastOpen([todo('a'), done], todo('a'))).toBe(true)
  expect(isLastOpen([todo('a'), todo('b')], todo('a'))).toBe(false)
  // Unchecking does not finish anything.
  expect(isLastOpen([done], done)).toBe(false)
})
