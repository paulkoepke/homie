import { expect, it } from 'vitest'
import { applyExpenseChange, type Expense, type ExpenseList, settle, totalExpenses } from './expense'

const created_at = '2027-01-01T10:00:00Z'
const member = (id: string) => ({ id, list_id: 'list', name: id, created_at })
const expense = (member_id: string, amount: number, to_member_id: string | null = null) => ({
  id: `${member_id}-${amount}`,
  list_id: 'list',
  member_id,
  to_member_id,
  title: 'Essen',
  amount,
  date: '2027-01-01',
  created_at,
})
const listOf = (ids: string[], expenses: Expense[]): ExpenseList => ({
  id: 'list',
  name: 'Urlaub',
  created_at,
  expense_members: ids.map(member),
  expenses,
})
const transfers = (ids: string[], expenses: Expense[]) =>
  settle(listOf(ids, expenses)).map(({ from, to, amount }) => [from.id, to.id, amount])

it('splits equally between two', () => {
  expect(transfers(['max', 'erika'], [expense('max', 5), expense('erika', 10)])).toEqual([
    ['max', 'erika', 2.5],
  ])
})

it('needs no payment without expenses or when everyone paid the same', () => {
  expect(transfers([], [])).toEqual([])
  expect(transfers(['a', 'b'], [])).toEqual([])
  expect(transfers(['a', 'b'], [expense('a', 7.3), expense('b', 7.3)])).toEqual([])
})

it('counts payments between members, but not as spent', () => {
  const expenses = [expense('a', 10), expense('b', 3, 'a')]
  expect(transfers(['a', 'b'], expenses)).toEqual([['b', 'a', 2]])
  expect(totalExpenses(listOf(['a', 'b'], expenses))).toBe(10)
  expect(transfers(['a', 'b'], [expense('a', 10), expense('b', 5, 'a')])).toEqual([])
})

it('settles several people, including those who paid nothing', () => {
  expect(transfers(['a', 'b', 'c'], [expense('a', 60), expense('b', 30)])).toEqual([['c', 'a', 30]])
  expect(transfers(['a', 'b', 'c'], [expense('a', 90)])).toEqual([
    ['b', 'a', 30],
    ['c', 'a', 30],
  ])
})

it('loses no cents when rounding and is even after paying', () => {
  const ids = ['a', 'b', 'c']
  const spent = [expense('c', 10), expense('b', 0.1), expense('b', 0.2)]
  const payments = settle(listOf(ids, spent)).map(({ from, to, amount }) =>
    expense(from.id, amount, to.id),
  )
  expect(payments).not.toEqual([])
  expect(transfers(ids, [...spent, ...payments])).toEqual([])
})

it('applies changes, also twice', () => {
  const list = listOf(['a', 'b'], [expense('a', 5)])
  const { expense_members, expenses, ...row } = list
  const change = {
    type: 'save-list',
    list: { ...row, name: 'Neu' },
    members: [member('a'), member('c')],
    removedIds: ['b'],
  } as const
  const once = applyExpenseChange([list], { ...change, members: [...change.members], removedIds: ['b'] })
  expect(once[0].name).toBe('Neu')
  expect(once[0].expense_members.map(({ id }) => id)).toEqual(['a', 'c'])
  expect(once[0].expenses).toEqual(expenses)
  expect(applyExpenseChange(once, { ...change, members: [...change.members], removedIds: ['b'] })).toEqual(once)
  expect(expense_members).toHaveLength(2)

  const edited = { ...expenses[0], amount: 6 }
  const saved = applyExpenseChange([list], { type: 'save', expense: edited })
  expect(saved[0].expenses).toEqual([edited])
  expect(applyExpenseChange(saved, { type: 'delete', id: edited.id })[0].expenses).toEqual([])
  expect(applyExpenseChange([list], { type: 'delete-list', id: 'list' })).toEqual([])
})
