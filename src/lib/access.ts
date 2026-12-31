import { queryOptions, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export interface Access {
  /** Null unless the status is "ok". */
  household_id: string | null
  /** Locked can be the account or the household, "none" is an account without a household. */
  status: 'ok' | 'locked' | 'none'
  is_admin: boolean
}

/** Only decides what to show. The database checks access to the data itself. */
export const accessQuery = queryOptions({
  queryKey: ['access'],
  // Fails right away when offline, because uploading a picture asks for it.
  networkMode: 'always',
  queryFn: async (): Promise<Access> => {
    const { data } = await supabase.rpc('my_access').single().throwOnError()
    return data as Access
  },
})

export const useAccess = () => useQuery(accessQuery).data
