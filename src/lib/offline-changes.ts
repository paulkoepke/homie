import { PostgrestError } from '@supabase/supabase-js'
import type { QueryKey } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

const queuedKeys: QueryKey[] = []

interface OfflineChanges<Data, Change> {
  /** Key of both the query with the data and the mutation that changes it. */
  key: QueryKey
  /** Applying a change twice must give the same result as applying it once. */
  applyChange: (data: Data, change: Change) => Data
  /** Must be safe to call twice with the same change. */
  sendChange: (change: Change) => Promise<void>
  /** Data with the same scope is sent in one order, for changes that need an earlier one of the other. */
  scope?: string
}

/**
 * Lets data be changed without a connection. Changes show at once, are kept on
 * the device and are sent in order when there is a connection.
 */
export function registerOfflineChanges<Data, Change>({
  key,
  applyChange,
  sendChange,
  scope = String(key[0]),
}: OfflineChanges<Data, Change>) {
  queuedKeys.push(key)
  // Registered by key, so that changes restored after a restart find it again.
  queryClient.setMutationDefaults(key, {
    mutationFn: sendChange,
    networkMode: 'online',
    // One after the other, in the order they were made.
    scope: { id: scope },
    // Bad reception in the store: keep trying unless the database said no.
    retry: (_count, error) => !(error instanceof PostgrestError && error.code),
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
    onMutate: async (change: Change) => {
      await queryClient.cancelQueries({ queryKey: key })
      queryClient.setQueryData<Data>(key, (data) => data && applyChange(data, change))
    },
    onSettled: () => {
      // Only after the last change, this one still counts as pending.
      if (queryClient.isMutating({ mutationKey: key }) <= 1) {
        void queryClient.invalidateQueries({ queryKey: key })
      }
    },
  })
}

/** Changes that have not reached the server yet, oldest first. */
export function pendingChanges<Change>(key: QueryKey): Change[] {
  return pendingMutations(key)
    .sort((a, b) => a.state.submittedAt - b.state.submittedAt)
    .map((mutation) => mutation.state.variables as Change)
}

export function isQueued(key: QueryKey | undefined): boolean {
  return queuedKeys.some((queued) => queued[0] === key?.[0])
}

/** Sends the changes that were left over when the app was last closed. */
export function resumeChanges() {
  for (const mutation of queuedKeys.flatMap(pendingMutations)) {
    mutation.continue().catch(() => {})
  }
}

function pendingMutations(key: QueryKey) {
  return queryClient.getMutationCache().findAll({ mutationKey: key, status: 'pending' })
}
