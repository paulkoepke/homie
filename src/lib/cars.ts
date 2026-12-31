import { queryOptions, useMutation } from '@tanstack/react-query'
import { APPOINTMENTS_KEY } from '@/lib/appointments'
import { applyCarChange, type Car, type CarChange } from '@/lib/car'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { supabase } from '@/lib/supabase'

export const CARS_KEY = ['cars']

/** All cars of the household, oldest first. */
export const carsQuery = queryOptions({
  queryKey: CARS_KEY,
  queryFn: async (): Promise<Car[]> => {
    const { data } = await supabase.from('cars').select('*').order('created_at').throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<CarChange>(CARS_KEY).reduce(applyCarChange, data)
  },
})

async function sendChange(change: CarChange): Promise<void> {
  const table = supabase.from('cars')
  switch (change.type) {
    case 'save':
      await table.upsert(change.car).throwOnError()
      break
    case 'delete':
      await table.delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({
  key: CARS_KEY,
  applyChange: applyCarChange,
  sendChange,
  // A new car has to arrive before its inspection.
  scope: APPOINTMENTS_KEY[0],
})

/** Changes the cars. Shows at once and is sent when there is a connection. */
export function useChangeCars() {
  return useMutation<void, Error, CarChange>({ mutationKey: CARS_KEY })
}
