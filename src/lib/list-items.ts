import type { Category } from '@/lib/catalog'
import type { Row } from '@/lib/row'
import { normalize } from '@/lib/search'
import { type Quantity, sumQuantities } from '@/lib/units'

export type ShoppingList = Row<'shopping_lists'>
export type ListItem = Row<'list_items'> & { recipes: { name: string } | null }

/** A change to the shopping lists themselves that can be stored and sent later. */
export type ShoppingListChange =
  | { type: 'add'; list: ShoppingList }
  | { type: 'rename'; id: string; name: string }
  | { type: 'delete'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applyShoppingListChange(
  lists: ShoppingList[],
  change: ShoppingListChange,
): ShoppingList[] {
  switch (change.type) {
    case 'add':
      return lists.some((list) => list.id === change.list.id) ? lists : [...lists, change.list]
    case 'rename':
      return lists.map((list) => (list.id === change.id ? { ...list, name: change.name } : list))
    case 'delete':
      return lists.filter((list) => list.id !== change.id)
  }
}

/** A change to the items that can be stored and sent later. */
export type ListChange =
  | { type: 'add'; items: ListItem[] }
  | { type: 'check'; ids: string[]; checkedAt: string | null }
  | { type: 'delete'; ids: string[] }
  | ({ type: 'quantity'; id: string } & Quantity)

/** Applying a change twice gives the same result as applying it once. */
export function applyChange(items: ListItem[], change: ListChange): ListItem[] {
  switch (change.type) {
    case 'add': {
      const known = new Set(items.map((item) => item.id))
      return [...items, ...change.items.filter((item) => !known.has(item.id))]
    }
    case 'check':
      return items.map((item) =>
        change.ids.includes(item.id) ? { ...item, checked_at: change.checkedAt } : item,
      )
    case 'delete':
      return items.filter((item) => !change.ids.includes(item.id))
    case 'quantity':
      return items.map((item) =>
        item.id === change.id ? { ...item, amount: change.amount, unit: change.unit } : item,
      )
  }
}

/**
 * Where an ingredient of a meal goes: always the default supermarket list. Ingredients from other
 * stores have no section there and get the fallback.
 */
export function mealTarget(lists: ShoppingList[], categories: Category[], section: Category) {
  const list = lists.find((list) => list.is_default && list.kind === 'supermarket')
  const category =
    section.list === 'supermarket'
      ? section
      : categories.find(({ list, is_fallback }) => list === 'supermarket' && is_fallback)
  return list && category && { list, category }
}

/** Items that are shown as one line: same ingredient or name, same state. */
export interface ItemGroup {
  key: string
  name: string
  quantity: string
  sources: string[]
  categoryId: string
  checkedAt: string | null
  items: ListItem[]
}

export function groupItems(items: ListItem[]): ItemGroup[] {
  const groups = new Map<string, ListItem[]>()
  for (const item of items) {
    const key = `${item.checked_at ? 'done' : 'open'}:${item.ingredient_id ?? normalize(item.name)}`
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups]
    .map(([key, items]) => {
      const newest = items.reduce((a, b) => (b.created_at > a.created_at ? b : a))
      return {
        key,
        name: newest.name,
        quantity: sumQuantities(items),
        sources: [...new Set(items.flatMap((item) => item.recipes?.name ?? []))],
        categoryId: newest.category_id,
        checkedAt: newest.checked_at,
        items,
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

/** Open groups by section in store order, and everything that is checked. */
export function arrangeList(items: ListItem[], categories: Category[]) {
  const groups = groupItems(items)
  return {
    sections: categories
      .map((category) => ({
        category,
        groups: groups.filter((group) => !group.checkedAt && group.categoryId === category.id),
      }))
      .filter((section) => section.groups.length > 0),
    done: groups
      .filter((group) => group.checkedAt)
      .sort((a, b) => b.checkedAt!.localeCompare(a.checkedAt!)),
  }
}
