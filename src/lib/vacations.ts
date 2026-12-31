import { queryOptions, useMutation } from '@tanstack/react-query'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { supabase } from '@/lib/supabase'
import { applyVacationChange, type VacationChange, type VacationPerson } from '@/lib/vacation'

export const VACATIONS_KEY = ['vacations']

/** Everyone who takes vacations, with all of them. */
export const vacationsQuery = queryOptions({
  queryKey: VACATIONS_KEY,
  queryFn: async (): Promise<VacationPerson[]> => {
    const { data } = await supabase
      .from('people')
      .select('*, vacation_allowances (*), vacations (*)')
      .order('created_at')
      .order('name')
      .throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<VacationChange>(VACATIONS_KEY).reduce(applyVacationChange, data)
  },
})

async function sendChange(change: VacationChange): Promise<void> {
  switch (change.type) {
    case 'save-person':
      await supabase.from('people').upsert(change.person).throwOnError()
      break
    case 'delete-person':
      await supabase.from('people').delete().eq('id', change.id).throwOnError()
      break
    case 'save-allowance':
      await supabase.from('vacation_allowances').upsert(change.allowance).throwOnError()
      break
    case 'save':
      await supabase.from('vacations').upsert(change.vacation).throwOnError()
      break
    case 'delete':
      await supabase.from('vacations').delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({ key: VACATIONS_KEY, applyChange: applyVacationChange, sendChange })

/** Changes the vacations. Shows at once and is sent when there is a connection. */
export function useChangeVacations() {
  return useMutation<void, Error, VacationChange>({ mutationKey: VACATIONS_KEY })
}
