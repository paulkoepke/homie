import type { Row } from '@/lib/row'

/** Paid by a member for everyone, or with to_member_id a payment between two of them. */
export type Expense = Row<'expenses'>
export type ExpenseMember = Row<'expense_members'>
type ExpenseListRow = Row<'expense_lists'>
export type ExpenseList = ExpenseListRow & {
  expense_members: ExpenseMember[]
  expenses: Expense[]
}

/** A change to the expenses that can be stored and sent later. */
export type ExpenseChange =
  | {
      type: 'save-list'
      list: ExpenseListRow
      /** Everyone who stays or is new. */
      members: ExpenseMember[]
      removedIds: string[]
    }
  | { type: 'delete-list'; id: string }
  | { type: 'save'; expense: Expense }
  | { type: 'delete'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applyExpenseChange(lists: ExpenseList[], change: ExpenseChange): ExpenseList[] {
  switch (change.type) {
    case 'save-list': {
      const { list, members, removedIds } = change
      const known = lists.find(({ id }) => id === list.id)
      if (!known) return [...lists, { ...list, expense_members: members, expenses: [] }]
      const changedIds = [...removedIds, ...members.map(({ id }) => id)]
      const others = known.expense_members.filter(({ id }) => !changedIds.includes(id))
      const saved = { ...known, ...list, expense_members: [...others, ...members] }
      return lists.map((other) => (other === known ? saved : other))
    }
    case 'delete-list':
      return lists.filter(({ id }) => id !== change.id)
    case 'save': {
      const { expense } = change
      return lists.map((list) => {
        if (list.id !== expense.list_id) return list
        const others = list.expenses.filter(({ id }) => id !== expense.id)
        return { ...list, expenses: [...others, expense] }
      })
    }
    case 'delete':
      return lists.map((list) => ({
        ...list,
        expenses: list.expenses.filter(({ id }) => id !== change.id),
      }))
  }
}

export interface Transfer {
  from: ExpenseMember
  to: ExpenseMember
  amount: number
}

type Settled = Pick<ExpenseList, 'expense_members' | 'expenses'>

/** What was spent in total, without payments between members. */
export const totalExpenses = ({ expenses }: Settled) =>
  sumCents(expenses.filter(({ to_member_id }) => !to_member_id)) / 100

const toCents = (euros: number) => Math.round(euros * 100)
const sumCents = (expenses: Expense[]) =>
  expenses.reduce((sum, { amount }) => sum + toCents(amount), 0)

/** Who has to pay whom, so that everyone has paid the same. Uses few payments. */
export function settle(list: Settled): Transfer[] {
  // Always in the same order, so that every device rounds the same way.
  const members = list.expense_members.toSorted((a, b) => a.id.localeCompare(b.id))
  if (members.length === 0) return []
  const total = toCents(totalExpenses(list))
  const share = Math.floor(total / members.length)
  // Cents that cannot be split, one each for the first members.
  const rest = total % members.length

  const balances = members.map((member, index) => {
    const paid = sumCents(list.expenses.filter(({ member_id }) => member_id === member.id))
    const received = sumCents(list.expenses.filter(({ to_member_id }) => to_member_id === member.id))
    return { member, cents: paid - received - share - (index < rest ? 1 : 0) }
  })

  const transfers: Transfer[] = []
  // The one who owes the most pays the one who gets the most, which settles at least one of them.
  for (;;) {
    balances.sort((a, b) => a.cents - b.cents)
    const from = balances[0]
    const to = balances[balances.length - 1]
    const cents = Math.min(-from.cents, to.cents)
    if (cents <= 0) return transfers
    from.cents += cents
    to.cents -= cents
    transfers.push({ from: from.member, to: to.member, amount: cents / 100 })
  }
}
