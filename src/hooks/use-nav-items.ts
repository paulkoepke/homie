import { adminItem, homeItem, settingsItem, tabItems } from '@/components/nav-items'
import { useAccess } from '@/lib/access'
import { useTabSettings } from '@/lib/tab-settings'
import { groupTabs } from '@/lib/tabs'

/** The pages the signed-in user can open: in the navigation, and listed on the page "Mehr". */
export function useNavItems() {
  const settings = useTabSettings()
  const access = useAccess()
  const { quick, others } = groupTabs(tabItems, settings)
  const adminItems = access?.is_admin ? [adminItem] : []
  // Without a household, there is nothing to see on the other pages.
  if (access && access.status !== 'ok') return { bar: [homeItem, ...adminItems], more: [] }
  const visible = others.filter(({ id }) => !settings.hidden.includes(id))
  return { bar: [homeItem, ...quick], more: [...visible, ...adminItems, settingsItem] }
}
