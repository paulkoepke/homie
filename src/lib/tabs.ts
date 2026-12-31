/** What a person changed about the tabs, stored in their user metadata. */
export interface TabSettings {
  /** Ids of the tabs in the chosen order. */
  order: string[]
  hidden: string[]
  /** Ids of the tabs with quick access, in their order. Missing until someone changes the tabs. */
  quick?: string[]
}

/** How many tabs fit into the bar of a phone, next to "Home" and "Mehr". */
export const QUICK_PLACES = 3

export const defaultTabSettings: TabSettings = { order: [], hidden: [] }

/** Puts the tabs in the chosen order. Tabs that were added to the app later come last. */
export function sortTabs<Tab extends { id: string }>(tabs: Tab[], order: string[]): Tab[] {
  const position = ({ id }: Tab) => (order.includes(id) ? order.indexOf(id) : order.length)
  return tabs.toSorted((a, b) => position(a) - position(b))
}

/** Splits the tabs into those with quick access and all others, which can be hidden. */
export function groupTabs<Tab extends { id: string }>(
  tabs: Tab[],
  { order, hidden, quick }: TabSettings,
): { quick: Tab[]; others: Tab[] } {
  const sorted = sortTabs(tabs, order)
  const chosen = quick
    ? sortTabs(tabs, quick).filter(({ id }) => quick.includes(id))
    : sorted.filter(({ id }) => !hidden.includes(id))
  const quickTabs = chosen.slice(0, QUICK_PLACES)
  return { quick: quickTabs, others: sorted.filter((tab) => !quickTabs.includes(tab)) }
}
