import { queryOptions, useMutation, useQuery } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'
import { storedUserMetadata, supabase } from '@/lib/supabase'
import { defaultTabSettings, type TabSettings } from '@/lib/tabs'

const TAB_SETTINGS_KEY = ['tab_settings']

const tabSettingsQuery = queryOptions({
  queryKey: TAB_SETTINGS_KEY,
  // Asks the server, because the stored session does not know changes from other devices.
  queryFn: async (): Promise<TabSettings> => {
    const { data, error } = await supabase.auth.getUser()
    if (error) throw error
    return data.user.user_metadata.tabs ?? defaultTabSettings
  },
  // Avoids showing the default tabs for a moment when the app starts.
  placeholderData: () => storedUserMetadata()?.tabs,
})

export const useTabSettings = () => useQuery(tabSettingsQuery).data ?? defaultTabSettings

/** Saves the tabs of the signed-in user, for all of their devices. Shows at once. */
export function useChangeTabSettings() {
  return useMutation({
    mutationKey: TAB_SETTINGS_KEY,
    // One after the other, so that the last change wins.
    scope: { id: 'tab_settings' },
    mutationFn: async (tabs: TabSettings) => {
      const { error } = await supabase.auth.updateUser({ data: { tabs } })
      if (error) throw error
    },
    onMutate: async (tabs) => {
      await queryClient.cancelQueries({ queryKey: TAB_SETTINGS_KEY })
      const previous = queryClient.getQueryData(tabSettingsQuery.queryKey)
      queryClient.setQueryData(tabSettingsQuery.queryKey, tabs)
      return { previous }
    },
    onError: (_error, _tabs, context) => {
      // Also offline, where reloading would have to wait.
      queryClient.setQueryData(tabSettingsQuery.queryKey, context?.previous)
    },
    onSettled: () => {
      // While more changes are waiting, the last one reloads the settings.
      if (queryClient.isMutating({ mutationKey: TAB_SETTINGS_KEY }) > 1) return
      void queryClient.invalidateQueries({ queryKey: TAB_SETTINGS_KEY })
    },
  })
}
