import { queryOptions, useMutation } from '@tanstack/react-query'
import { applyExpenseChange, type ExpenseChange, type ExpenseList } from '@/lib/expense'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { supabase } from '@/lib/supabase'

export const EXPENSES_KEY = ['expenses']

/** All lists with their members and expenses. */
export const expenseListsQuery = queryOptions({
  queryKey: EXPENSES_KEY,
  queryFn: async (): Promise<ExpenseList[]> => {
    const { data } = await supabase
      .from('expense_lists')
      .select('*, expense_members (*), expenses (*)')
      .order('created_at')
      .order('created_at', { referencedTable: 'expense_members' })
      .throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<ExpenseChange>(EXPENSES_KEY).reduce(applyExpenseChange, data)
  },
})

async function sendChange(change: ExpenseChange): Promise<void> {
  switch (change.type) {
    case 'save-list':
      await supabase.from('expense_lists').upsert(change.list).throwOnError()
      await supabase.from('expense_members').upsert(change.members).throwOnError()
      if (change.removedIds.length > 0) {
        await supabase.from('expense_members').delete().in('id', change.removedIds).throwOnError()
      }
      break
    case 'delete-list':
      await supabase.from('expense_lists').delete().eq('id', change.id).throwOnError()
      break
    case 'save':
      await supabase.from('expenses').upsert(change.expense).throwOnError()
      break
    case 'delete':
      await supabase.from('expenses').delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({ key: EXPENSES_KEY, applyChange: applyExpenseChange, sendChange })

/** Changes the expenses. Shows at once and is sent when there is a connection. */
export function useChangeExpenses() {
  return useMutation<void, Error, ExpenseChange>({ mutationKey: EXPENSES_KEY })
}
