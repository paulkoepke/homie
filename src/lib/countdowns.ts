import { queryOptions, useMutation, useQuery } from '@tanstack/react-query'
import { appointmentsQuery } from '@/lib/appointments'
import { contactsQuery } from '@/lib/contacts'
import {
  applyCountdownChange,
  type Countdown,
  type CountdownChange,
  type LinkData,
} from '@/lib/countdown'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { petsQuery } from '@/lib/pets'
import { supabase } from '@/lib/supabase'
import { vacationsQuery } from '@/lib/vacations'

export const COUNTDOWNS_KEY = ['countdowns']

export const countdownsQuery = queryOptions({
  queryKey: COUNTDOWNS_KEY,
  queryFn: async (): Promise<Countdown[]> => {
    const { data } = await supabase.from('countdowns').select('*').throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<CountdownChange>(COUNTDOWNS_KEY).reduce(applyCountdownChange, data)
  },
})

async function sendChange(change: CountdownChange): Promise<void> {
  const table = supabase.from('countdowns')
  switch (change.type) {
    case 'save':
      await table.upsert(change.countdown).throwOnError()
      break
    case 'delete':
      await table.delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({ key: COUNTDOWNS_KEY, applyChange: applyCountdownChange, sendChange })

/** Changes the countdowns. Shows at once and is sent when there is a connection. */
export function useChangeCountdowns() {
  return useMutation<void, Error, CountdownChange>({ mutationKey: COUNTDOWNS_KEY })
}

/** The countdowns and everything they can be linked to. No data until all of it is loaded. */
export function useCountdowns() {
  const countdowns = useQuery(countdownsQuery)
  const appointments = useQuery(appointmentsQuery)
  const people = useQuery(vacationsQuery)
  const contacts = useQuery(contactsQuery)
  const pets = useQuery(petsQuery)
  const data: LinkData | undefined =
    appointments.data && people.data && contacts.data && pets.data
      ? {
          appointments: appointments.data,
          people: people.data,
          contacts: contacts.data,
          pets: pets.data,
        }
      : undefined
  return {
    queries: [countdowns, appointments, people, contacts, pets],
    countdowns: data && countdowns.data,
    data,
  }
}
