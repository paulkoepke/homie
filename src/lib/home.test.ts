import { expect, it } from 'vitest'
import {
  applyHomeChange,
  type CostType,
  costHistory,
  type Home,
  type HomeCost,
  monthlyCosts,
} from './home'

const created_at = '2027-01-01T00:00:00Z'
const cost = (id: string, type_id: string, date: string, amount = 800): HomeCost => ({
  id,
  type_id,
  date,
  amount,
  created_at,
})
const costType = (id: string, home_costs: HomeCost[], in_total = true): CostType => ({
  id,
  home_id: 'home',
  name: id,
  in_total,
  created_at,
  home_costs,
})
const home: Home = {
  id: 'home',
  street: '',
  house_number: '',
  postal_code: '',
  city: '',
  state: null,
  residents: 2,
  home_cost_types: [
    costType('rent', [cost('a', 'rent', '2027-01-01'), cost('b', 'rent', '2027-02-01', 820.5)]),
    costType('water', [cost('c', 'water', '2027-01-01', 30)]),
  ],
}

it('gives the same result when a change is applied twice', () => {
  const { home_costs: _, ...power } = costType('power', [])
  for (const change of [
    {
      type: 'address',
      id: 'home',
      address: {
        street: 'Am Markt',
        house_number: '1',
        postal_code: '12345',
        city: 'Berlin',
        state: 'BE',
      },
    },
    { type: 'residents', id: 'home', residents: 3 },
    { type: 'add-type', costType: power },
    { type: 'edit-type', id: 'water', name: 'Wasser', in_total: false },
    { type: 'delete-type', id: 'water' },
    { type: 'add-cost', cost: cost('d', 'water', '2027-01-04') },
    { type: 'delete-cost', id: 'a' },
  ] as const) {
    const once = applyHomeChange(home, change)
    expect(once).not.toEqual(home)
    expect(applyHomeChange(once, change)).toEqual(once)
  }
})

it('adds an amount only to its own kind, the latest first', () => {
  const changed = applyHomeChange(home, { type: 'add-cost', cost: cost('d', 'rent', '2027-03-01') })
  expect(changed.home_cost_types.map((type) => costHistory(type).map(({ id }) => id))).toEqual([
    ['d', 'b', 'a'],
    ['c'],
  ])
})

it('adds up the current amounts that count and splits them', () => {
  expect(monthlyCosts(home)).toEqual({ total: 850.5, perHead: 425.25 })
  const types = [...home.home_cost_types, costType('part', [cost('e', 'part', '2027-01-01')], false)]
  expect(monthlyCosts({ ...home, home_cost_types: [...types, costType('empty', [])] }).total).toBe(850.5)
})
