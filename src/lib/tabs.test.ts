import { expect, it } from 'vitest'
import { defaultTabSettings, groupTabs, sortTabs, type TabSettings } from './tabs'

const tabs = ['week', 'lists', 'todos', 'chat', 'car'].map((id) => ({ id }))
const ids = (some: { id: string }[]) => some.map(({ id }) => id)
const groupedIds = (settings: Partial<TabSettings>) => {
  const { quick, others } = groupTabs(tabs, { ...defaultTabSettings, ...settings })
  return { quick: ids(quick), others: ids(others) }
}

it('sorts by the chosen order, with new tabs last and unknown ones ignored', () => {
  expect(sortTabs(tabs, [])).toEqual(tabs)
  expect(ids(sortTabs(tabs, ['gone', 'todos', 'week']))).toEqual([
    'todos',
    'week',
    'lists',
    'chat',
    'car',
  ])
})

it('gives the first visible tabs quick access until someone chooses', () => {
  expect(groupedIds({})).toEqual({ quick: ['week', 'lists', 'todos'], others: ['chat', 'car'] })
  expect(groupedIds({ order: ['car', 'week'], hidden: ['week'] })).toEqual({
    quick: ['car', 'lists', 'todos'],
    others: ['week', 'chat'],
  })
})

it('uses the chosen tabs in their own order, also when there are fewer than places', () => {
  expect(groupedIds({ quick: ['chat', 'gone', 'week'], order: ['car'] })).toEqual({
    quick: ['chat', 'week'],
    others: ['car', 'lists', 'todos'],
  })
  expect(groupedIds({ quick: [] }).quick).toEqual([])
})

it('never gives more tabs quick access than fit', () => {
  expect(groupedIds({ quick: ['car', 'chat', 'todos', 'week'] })).toEqual({
    quick: ['car', 'chat', 'todos'],
    others: ['week', 'lists'],
  })
})
