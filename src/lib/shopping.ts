import { queryOptions, useMutation } from '@tanstack/react-query'
import type { Category, Ingredient } from '@/lib/catalog'
import {
  applyChange,
  applyShoppingListChange,
  type ListChange,
  type ListItem,
  type ShoppingList,
  type ShoppingListChange,
} from '@/lib/list-items'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { queryClient } from '@/lib/query-client'
import { supabase } from '@/lib/supabase'
import type { Quantity } from '@/lib/units'

export const LIST_KEY = ['list_items']
export const SHOPPING_LISTS_KEY = ['shopping_lists']

/** Lists and items are sent in one order, because an item needs its list. */
const scope = 'shopping'

export const shoppingListsQuery = queryOptions({
  queryKey: SHOPPING_LISTS_KEY,
  queryFn: async (): Promise<ShoppingList[]> => {
    const { data } = await supabase
      .from('shopping_lists')
      .select()
      .order('created_at')
      // The default lists were created at the same time.
      .order('kind')
      .throwOnError()
    return pendingChanges<ShoppingListChange>(SHOPPING_LISTS_KEY).reduce(
      applyShoppingListChange,
      data,
    )
  },
})

async function sendShoppingListChange(change: ShoppingListChange): Promise<void> {
  const table = supabase.from('shopping_lists')
  switch (change.type) {
    case 'add':
      await table
        .upsert(change.list, { onConflict: 'id', ignoreDuplicates: true })
        .throwOnError()
      break
    case 'rename':
      await table.update({ name: change.name }).eq('id', change.id).throwOnError()
      break
    case 'delete':
      await table.delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({
  key: SHOPPING_LISTS_KEY,
  applyChange: applyShoppingListChange,
  sendChange: sendShoppingListChange,
  scope,
})

/** Adds, renames and deletes lists. Shows at once and is sent when there is a connection. */
export function useChangeShoppingLists() {
  return useMutation<void, Error, ShoppingListChange>({ mutationKey: SHOPPING_LISTS_KEY })
}

export const listItemsQuery = queryOptions({
  queryKey: LIST_KEY,
  queryFn: async (): Promise<ListItem[]> => {
    const { data } = await supabase
      .from('list_items')
      .select('*, recipes (name)')
      .order('created_at')
      .throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<ListChange>(LIST_KEY).reduce(applyChange, data)
  },
})

async function sendChange(change: ListChange): Promise<void> {
  const table = supabase.from('list_items')
  switch (change.type) {
    case 'add':
      // Ignoring duplicates makes it safe to send a change twice.
      await table
        .upsert(
          change.items.map(({ recipes: _recipes, ...item }) => item),
          { onConflict: 'id', ignoreDuplicates: true },
        )
        .throwOnError()
      break
    case 'check':
      await table.update({ checked_at: change.checkedAt }).in('id', change.ids).throwOnError()
      break
    case 'delete':
      await table.delete().in('id', change.ids).throwOnError()
      break
    case 'quantity':
      await table
        .update({ amount: change.amount, unit: change.unit })
        .eq('id', change.id)
        .throwOnError()
      break
  }
}

registerOfflineChanges({ key: LIST_KEY, applyChange, sendChange, scope })

/** Changes the items on the lists. Shows at once and is sent when there is a connection. */
export function useChangeList() {
  return useMutation<void, Error, ListChange>({ mutationKey: LIST_KEY })
}

export function useSetItemCategory() {
  return useMutation({
    mutationFn: async ({ itemId, categoryId }: { itemId: string; categoryId: string }) => {
      await supabase
        .rpc('set_item_category', { p_item_id: itemId, p_category_id: categoryId })
        .throwOnError()
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: LIST_KEY }),
        queryClient.invalidateQueries({ queryKey: ['ingredients'] }),
      ]),
  })
}

interface NewItem extends Quantity {
  name: string
  list: ShoppingList
  /** Has to be of the same kind as the list. */
  category: Category
  ingredient?: Ingredient
  meal?: { id: string; recipe: { id: string; name: string } }
}

/** The id is chosen here, so that an item can be changed before it is sent. */
export function createItem({
  name,
  amount,
  unit,
  list,
  category,
  ingredient,
  meal,
}: NewItem): ListItem {
  return {
    id: crypto.randomUUID(),
    list_id: list.id,
    list: list.kind,
    name,
    ingredient_id: ingredient?.id ?? null,
    category_id: category.id,
    amount,
    unit: amount === null ? null : unit,
    checked_at: null,
    meal_plan_id: meal?.id ?? null,
    recipe_id: meal?.recipe.id ?? null,
    created_at: new Date().toISOString(),
    recipes: meal ? { name: meal.recipe.name } : null,
  }
}
