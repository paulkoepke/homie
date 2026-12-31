import { onlineManager, type Query, QueryClient } from '@tanstack/react-query'
import { FUEL_KEY } from '@/lib/fuel'
import { WEATHER_KEY } from '@/lib/weather'

// It only listens for changes and would assume a connection when started offline.
onlineManager.setOnline(navigator.onLine)

export const queryClient = new QueryClient({
  defaultOptions: {
    // Loaded data is stored on the device and stays available offline.
    queries: { gcTime: Infinity, staleTime: 10_000 },
    // Fail right away when offline. Some data queues its changes, see offline-changes.ts.
    mutations: { networkMode: 'always' },
  },
})

const isExternal = ({ queryKey }: Query) =>
  queryKey[0] === WEATHER_KEY || queryKey[0] === FUEL_KEY

/** Loads the data of the household again. The weather and fuel prices only reload when they are old. */
export const refreshData = () =>
  Promise.all([
    queryClient.invalidateQueries({ predicate: (query) => !isExternal(query) }),
    queryClient.refetchQueries({ predicate: isExternal, type: 'active', stale: true }),
  ])
