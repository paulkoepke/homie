import { defaultShouldDehydrateQuery } from '@tanstack/react-query'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import type { PersistQueryClientProviderProps } from '@tanstack/react-query-persist-client'
import { isQueued } from '@/lib/offline-changes'
import { IMAGE_KEY } from '@/lib/images'

/** Keeps loaded data and unsent changes on the device. */
export const persistOptions: PersistQueryClientProviderProps['persistOptions'] = {
  persister: createSyncStoragePersister({
    storage: window.localStorage,
    key: 'homie-cache',
    throttleTime: 100,
  }),
  maxAge: 1000 * 60 * 60 * 24 * 60,
  // Increase when the shape of stored data changes.
  buster: '1',
  dehydrateOptions: {
    // Object URLs of pictures are only valid until the app is closed.
    shouldDehydrateQuery: (query) =>
      defaultShouldDehydrateQuery(query) && query.queryKey[0] !== IMAGE_KEY,
    // The default skips changes that were being sent when the app was closed.
    shouldDehydrateMutation: (mutation) =>
      mutation.state.status === 'pending' && isQueued(mutation.options.mutationKey),
  },
}
