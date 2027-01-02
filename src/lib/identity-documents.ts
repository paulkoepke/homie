import { queryOptions, useMutation } from '@tanstack/react-query'
import {
  applyIdentityDocumentChange,
  type IdentityDocument,
  type IdentityDocumentChange,
} from '@/lib/identity-document'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { supabase } from '@/lib/supabase'

export const IDENTITY_DOCUMENTS_KEY = ['identity_documents']

export const identityDocumentsQuery = queryOptions({
  queryKey: IDENTITY_DOCUMENTS_KEY,
  queryFn: async (): Promise<IdentityDocument[]> => {
    const { data } = await supabase.from('identity_documents').select().throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<IdentityDocumentChange>(IDENTITY_DOCUMENTS_KEY).reduce(
      applyIdentityDocumentChange,
      data,
    )
  },
})

async function sendChange(change: IdentityDocumentChange): Promise<void> {
  switch (change.type) {
    case 'save':
      await supabase.from('identity_documents').upsert(change.document).throwOnError()
      break
    case 'delete':
      await supabase.from('identity_documents').delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({
  key: IDENTITY_DOCUMENTS_KEY,
  applyChange: applyIdentityDocumentChange,
  sendChange,
})

/** Changes the documents. Shows at once and is sent when there is a connection. */
export function useChangeIdentityDocuments() {
  return useMutation<void, Error, IdentityDocumentChange>({ mutationKey: IDENTITY_DOCUMENTS_KEY })
}
