import { expect, it } from 'vitest'
import type { Category } from './catalog'
import {
  applyChange,
  applyShoppingListChange,
  arrangeList,
  groupItems,
  type ListItem,
  mealTarget,
  type ShoppingList,
  type ShoppingListChange,
} from './list-items'

let id = 0
const item = (change: Partial<ListItem>): ListItem => ({
  id: String(++id),
  list_id: 'market',
  list: 'supermarket',
  name: 'Tomaten',
  ingredient_id: null,
  category_id: 'produce',
  amount: null,
  unit: null,
  checked_at: null,
  meal_plan_id: null,
  recipe_id: null,
  created_at: `2027-01-01T00:00:${String(id).padStart(2, '0')}Z`,
  recipes: null,
  ...change,
})

it('merges the same ingredient from several meals', () => {
  const groups = groupItems([
    item({ ingredient_id: 'beef', name: 'Hack', amount: 400, unit: 'g', recipes: { name: 'Lasagne' } }),
    item({ ingredient_id: 'beef', name: 'Hack', amount: 250, unit: 'g', recipes: { name: 'Chili' } }),
    item({ ingredient_id: 'beef', name: 'Hack', amount: 0.5, unit: 'kg' }),
  ])
  expect(groups).toHaveLength(1)
  expect(groups[0]).toMatchObject({ quantity: '1,15 kg', sources: ['Lasagne', 'Chili'] })
})

it('merges free items by name, but keeps checked ones apart', () => {
  const groups = groupItems([
    item({ name: 'Kerzen' }),
    item({ name: ' kerzen' }),
    item({ name: 'Kerzen', checked_at: '2027-01-01T10:00:00Z' }),
  ])
  expect(groups.map((group) => group.items.length).sort()).toEqual([1, 2])
})

it('sorts sections in store order and leaves out empty ones', () => {
  const categories = ['produce', 'bread', 'frozen'].map((id) => ({ id }) as Category)
  const { sections, done } = arrangeList(
    [
      item({ name: 'Eis', category_id: 'frozen' }),
      item({ name: 'Zucchini' }),
      item({ name: 'Äpfel' }),
      item({ name: 'Brot', category_id: 'bread', checked_at: '2027-01-01T10:00:00Z' }),
    ],
    categories,
  )
  expect(sections.map((s) => [s.category.id, s.groups.map((g) => g.name)])).toEqual([
    ['produce', ['Äpfel', 'Zucchini']],
    ['frozen', ['Eis']],
  ])
  expect(done.map((group) => group.name)).toEqual(['Brot'])
})

it('applies changes repeatedly without duplicates', () => {
  const a = item({})
  const b = item({})
  const added = applyChange(applyChange([a], { type: 'add', items: [b] }), { type: 'add', items: [b] })
  expect(added).toEqual([a, b])
  const checked = applyChange(added, { type: 'check', ids: [a.id], checkedAt: 'now' })
  expect(checked.map((i) => i.checked_at)).toEqual(['now', null])
  expect(applyChange(checked, { type: 'delete', ids: [a.id] })).toEqual([b])
  const changed = applyChange(added, { type: 'quantity', id: b.id, amount: 2, unit: 'can' })
  expect(changed).toEqual([a, { ...b, amount: 2, unit: 'can' }])
})

const list = (id: string, kind: ShoppingList['kind']): ShoppingList => ({
  id,
  name: id,
  kind,
  is_default: false,
  created_at: '2027-01-01T00:00:00Z',
})

it('applies changes to lists repeatedly without duplicates', () => {
  const lists = [list('market', 'supermarket')]
  const changes: ShoppingListChange[] = [
    { type: 'add', list: list('party', 'other') },
    { type: 'rename', id: 'market', name: 'Neu' },
    { type: 'delete', id: 'market' },
  ]
  for (const change of changes) {
    const once = applyShoppingListChange(lists, change)
    expect(once).not.toEqual(lists)
    expect(applyShoppingListChange(once, change)).toEqual(once)
  }
})

it('always puts meals on the default supermarket list', () => {
  const produce = { id: 'produce', list: 'supermarket', is_fallback: false } as Category
  const rest = { id: 'rest', list: 'supermarket', is_fallback: true } as Category
  const hair = { id: 'hair', list: 'drugstore', is_fallback: false } as Category
  const market = { ...list('market', 'supermarket'), is_default: true }
  const lists = [list('second', 'supermarket'), market]
  const categories = [produce, rest, hair]
  expect(mealTarget(lists, categories, produce)).toEqual({ list: market, category: produce })
  expect(mealTarget(lists, categories, hair)).toEqual({ list: market, category: rest })
})
