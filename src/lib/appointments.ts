import { queryOptions, useMutation } from '@tanstack/react-query'
import { type Appointment, type AppointmentChange, applyAppointmentChange } from '@/lib/agenda'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { supabase } from '@/lib/supabase'

export const APPOINTMENTS_KEY = ['appointments']

export const appointmentsQuery = queryOptions({
  queryKey: APPOINTMENTS_KEY,
  queryFn: async (): Promise<Appointment[]> => {
    const { data } = await supabase.from('appointments').select('*').throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<AppointmentChange>(APPOINTMENTS_KEY).reduce(applyAppointmentChange, data)
  },
})

async function sendChange(change: AppointmentChange): Promise<void> {
  const table = supabase.from('appointments')
  switch (change.type) {
    case 'save':
      await table.upsert(change.appointment).throwOnError()
      break
    case 'delete':
      await table.delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({
  key: APPOINTMENTS_KEY,
  applyChange: applyAppointmentChange,
  sendChange,
})

/** Changes the appointments. Shows at once and is sent when there is a connection. */
export function useChangeAppointments() {
  return useMutation<void, Error, AppointmentChange>({ mutationKey: APPOINTMENTS_KEY })
}
