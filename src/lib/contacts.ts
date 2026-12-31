import { queryOptions, useMutation } from '@tanstack/react-query'
import { applyContactChange, type Contact, type ContactChange } from '@/lib/contact'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { supabase } from '@/lib/supabase'

// Not "contacts": devices may still have data stored under it in an older shape.
export const CONTACTS_KEY = ['people']

export const contactsQuery = queryOptions({
  queryKey: CONTACTS_KEY,
  queryFn: async (): Promise<Contact[]> => {
    const { data } = await supabase.from('contacts').select('*').throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<ContactChange>(CONTACTS_KEY).reduce(applyContactChange, data)
  },
})

async function sendChange(change: ContactChange): Promise<void> {
  const table = supabase.from('contacts')
  switch (change.type) {
    case 'save':
      await table.upsert(change.contact).throwOnError()
      break
    case 'delete':
      await table.delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({ key: CONTACTS_KEY, applyChange: applyContactChange, sendChange })

/** Changes the contacts. Shows at once and is sent when there is a connection. */
export function useChangeContacts() {
  return useMutation<void, Error, ContactChange>({ mutationKey: CONTACTS_KEY })
}
