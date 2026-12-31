import { expect, it } from 'vitest'
import {
  applyCarChange,
  type Car,
  normalizePlate,
  normalizeVin,
  parseMileage,
} from './car'

const car = (id: string, name = id): Car => ({
  id,
  name,
  license_plate: '',
  vin: '',
  type_key: '',
  first_registration: null,
  purchase_date: null,
  mileage: null,
  fuel: '',
  engine_oil: '',
  tire_size: '',
  tire_pressure: '',
  insurer: '',
  insurance_number: '',
  insurance_cost: null,
  breakdown_phone: '',
  note: '',
  created_at: '2027-01-01T00:00:00Z',
})

it('adds, replaces and deletes, also when applied twice', () => {
  for (const [change, expected] of [
    [{ type: 'save', car: car('b') }, ['a', 'b']],
    [{ type: 'save', car: car('a', 'new') }, ['new']],
    [{ type: 'delete', id: 'a' }, []],
  ] as const) {
    const once = applyCarChange([car('a')], change)
    expect(once.map(({ name }) => name)).toEqual(expected)
    expect(applyCarChange(once, change)).toEqual(once)
  }
})

it('cleans up typed numbers', () => {
  expect(normalizeVin(' wvwzzz 1jz3w 386752 ')).toBe('WVWZZZ1JZ3W386752')
  expect(normalizePlate(' m-ab  123e ')).toBe('M-AB 123E')
})

it('reads the mileage with or without separators', () => {
  expect(['', '84500', '84.500', '84 500 km'].map(parseMileage)).toEqual([null, 84500, 84500, 84500])
  expect(['viel', '-5', '84,5', '12345678'].map(parseMileage)).toEqual(Array(4).fill(undefined))
})
