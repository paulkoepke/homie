import { useEffect, useState } from 'react'
import { queryClient } from '@/lib/query-client'
import { clearImages } from '@/lib/images'
import { hasStoredSession, supabase } from '@/lib/supabase'

/** Only decides what to show. The database checks access to the data itself. */
export function useSignedIn() {
  const [signedIn, setSignedIn] = useState(hasStoredSession)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        queryClient.clear()
        void clearImages()
      }
      setSignedIn(session !== null || (event !== 'SIGNED_OUT' && hasStoredSession()))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return signedIn
}
