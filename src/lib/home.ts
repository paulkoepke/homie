import type { Address } from '@/lib/address'
import type { Row } from '@/lib/row'
import { latestFirst } from '@/lib/dates'

export type HomeCost = Row<'home_costs'>
type CostTypeRow = Row<'home_cost_types'>
/** A kind of monthly cost, chosen by the household, with all its amounts. */
export type CostType = CostTypeRow & { home_costs: HomeCost[] }
export type Home = Row<'homes'> & { home_cost_types: CostType[] }

/** A change to the home that can be stored and sent later. */
export type HomeChange =
  | { type: 'address'; id: string; address: Address & Pick<Home, 'state'> }
  | { type: 'residents'; id: string; residents: number }
  | { type: 'add-type'; costType: CostTypeRow }
  | { type: 'edit-type'; id: string; name: string; in_total: boolean }
  | { type: 'delete-type'; id: string }
  | { type: 'add-cost'; cost: HomeCost }
  | { type: 'delete-cost'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applyHomeChange(home: Home, change: HomeChange): Home {
  const types = home.home_cost_types
  switch (change.type) {
    case 'address':
      return { ...home, ...change.address }
    case 'residents':
      return { ...home, residents: change.residents }
    case 'add-type':
      if (types.some(({ id }) => id === change.costType.id)) return home
      return { ...home, home_cost_types: [...types, { ...change.costType, home_costs: [] }] }
    case 'edit-type': {
      const { id, name, in_total } = change
      return {
        ...home,
        home_cost_types: types.map((type) => (type.id === id ? { ...type, name, in_total } : type)),
      }
    }
    case 'delete-type':
      return { ...home, home_cost_types: types.filter(({ id }) => id !== change.id) }
    case 'add-cost': {
      const { cost } = change
      return {
        ...home,
        home_cost_types: types.map((type) =>
          type.id === cost.type_id
            ? { ...type, home_costs: [...type.home_costs.filter(({ id }) => id !== cost.id), cost] }
            : type,
        ),
      }
    }
    case 'delete-cost':
      return {
        ...home,
        home_cost_types: types.map((type) => ({
          ...type,
          home_costs: type.home_costs.filter(({ id }) => id !== change.id),
        })),
      }
  }
}

/** All amounts of one kind, the current one first. */
export const costHistory = (type: CostType) => latestFirst(type.home_costs)

/** The current amounts per month of everything that counts, in euros. */
export function monthlyCosts(home: Home): { total: number; perHead: number } {
  const total = home.home_cost_types
    .filter(({ in_total }) => in_total)
    .reduce((sum, type) => sum + (costHistory(type).at(0)?.amount ?? 0), 0)
  return { total, perHead: total / home.residents }
}
