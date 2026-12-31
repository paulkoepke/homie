import { queryOptions, useMutation } from '@tanstack/react-query'
import { applyHomeChange, type Home, type HomeChange } from '@/lib/home'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { supabase } from '@/lib/supabase'

// Not "housing": devices may still have data stored under it in an older shape.
export const HOUSING_KEY = ['home']

/** The one home of the household with the history of all costs. */
export const homeQuery = queryOptions({
  queryKey: HOUSING_KEY,
  queryFn: async (): Promise<Home> => {
    const { data } = await supabase
      .from('homes')
      .select('*, home_cost_types (*, home_costs (*))')
      .order('created_at', { referencedTable: 'home_cost_types' })
      .limit(1)
      .single()
      .throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<HomeChange>(HOUSING_KEY).reduce(applyHomeChange, data)
  },
})

async function sendChange(change: HomeChange): Promise<void> {
  // Ignoring duplicates makes it safe to send a change twice.
  const ignoreDuplicates = { onConflict: 'id', ignoreDuplicates: true }
  switch (change.type) {
    case 'address':
      await supabase
        .from('homes')
        .update(change.address)
        .eq('id', change.id)
        .throwOnError()
      break
    case 'residents':
      await supabase
        .from('homes')
        .update({ residents: change.residents })
        .eq('id', change.id)
        .throwOnError()
      break
    case 'add-type':
      await supabase
        .from('home_cost_types')
        .upsert(change.costType, ignoreDuplicates)
        .throwOnError()
      break
    case 'edit-type':
      await supabase
        .from('home_cost_types')
        .update({ name: change.name, in_total: change.in_total })
        .eq('id', change.id)
        .throwOnError()
      break
    case 'delete-type':
      await supabase.from('home_cost_types').delete().eq('id', change.id).throwOnError()
      break
    case 'add-cost':
      await supabase.from('home_costs').upsert(change.cost, ignoreDuplicates).throwOnError()
      break
    case 'delete-cost':
      await supabase.from('home_costs').delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({ key: HOUSING_KEY, applyChange: applyHomeChange, sendChange })

/** Changes the home. Shows at once and is sent when there is a connection. */
export function useChangeHome() {
  return useMutation<void, Error, HomeChange>({ mutationKey: HOUSING_KEY })
}
