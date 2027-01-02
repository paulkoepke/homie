import { queryOptions, useMutation } from '@tanstack/react-query'
import { applyMeterChange, type Meter, type MeterChange } from '@/lib/meter'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { supabase } from '@/lib/supabase'

export const METERS_KEY = ['meters']

/** All meters with their readings. */
export const metersQuery = queryOptions({
  queryKey: METERS_KEY,
  queryFn: async (): Promise<Meter[]> => {
    const { data } = await supabase.from('meters').select('*, meter_readings (*)').throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<MeterChange>(METERS_KEY).reduce(applyMeterChange, data)
  },
})

async function sendChange(change: MeterChange): Promise<void> {
  switch (change.type) {
    case 'save':
      await supabase.from('meters').upsert(change.meter).throwOnError()
      break
    case 'delete':
      await supabase.from('meters').delete().eq('id', change.id).throwOnError()
      break
    case 'save-reading':
      await supabase.from('meter_readings').upsert(change.reading).throwOnError()
      break
    case 'delete-reading':
      await supabase.from('meter_readings').delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({ key: METERS_KEY, applyChange: applyMeterChange, sendChange })

/** Changes the meters. Shows at once and is sent when there is a connection. */
export function useChangeMeters() {
  return useMutation<void, Error, MeterChange>({ mutationKey: METERS_KEY })
}
