export const normalize = (text: string) => text.trim().toLocaleLowerCase('de')

export const isSameName = (a: string, b: string) => normalize(a) === normalize(b)

/** Items whose name contains the search text, names starting with it first. */
export function searchByName<T extends { name: string }>(items: T[], search: string): T[] {
  const text = normalize(search)
  const matches = items.filter((item) => normalize(item.name).includes(text))
  const startsWith = (item: T) => normalize(item.name).startsWith(text)
  return [...matches.filter(startsWith), ...matches.filter((item) => !startsWith(item))]
}
