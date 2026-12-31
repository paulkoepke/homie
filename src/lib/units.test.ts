import { describe, expect, it } from 'vitest'
import { formatAmount, parseAmount, parseEntry, type Quantity, sumQuantities, type Unit } from './units'

describe('parseAmount', () => {
  it.each([
    ['400', 400],
    [' 0,5 ', 0.5],
    ['1.25', 1.25],
    ['', null],
    ['  ', null],
  ])('accepts %j', (input, expected) => expect(parseAmount(input)).toBe(expected))

  it.each(['0', '0,00', '-1', 'abc', '1,', '1.000', '1/2', '1e3'])('rejects %j', (input) =>
    expect(parseAmount(input)).toBeUndefined(),
  )
})

it('formats amounts so that they can be parsed again', () => {
  for (const amount of [0.5, 1, 1.25, 1500]) {
    expect(parseAmount(formatAmount(amount))).toBe(amount)
  }
  expect(formatAmount(0.5)).toBe('0,5')
})

const q = (amount: number | null, unit: Unit | null = null): Quantity => ({ amount, unit })

describe('sumQuantities', () => {
  it.each<[string, Quantity[], string]>([
    ['same unit', [q(400, 'g'), q(250, 'g')], '650 g'],
    ['g and kg', [q(400, 'g'), q(1, 'kg')], '1,4 kg'],
    ['ml and l', [q(200, 'ml'), q(0.5, 'l')], '700 ml'],
    ['no floating point noise', [q(0.1, 'l'), q(0.2, 'l'), q(1, 'l')], '1,3 l'],
    ['different units', [q(400, 'g'), q(2, 'piece')], '400 g + 2 Stück'],
    ['plural', [q(1, 'can'), q(1, 'can')], '2 Dosen'],
    ['singular', [q(1, 'jar')], '1 Glas'],
    ['no amounts', [q(null), q(null)], ''],
    ['with and without amount', [q(2, 'piece'), q(null)], '2 Stück + etwas'],
  ])('%s', (_name, quantities, expected) => expect(sumQuantities(quantities)).toBe(expected))
})

describe('parseEntry', () => {
  it.each<[string, string, number | null, Unit | null]>([
    ['Milch', 'Milch', null, null],
    ['2 Paprika', 'Paprika', 2, 'piece'],
    ['500g Hack', 'Hack', 500, 'g'],
    ['1,5 l Milch', 'Milch', 1.5, 'l'],
    ['2 Dosen gehackte  Tomaten', 'gehackte Tomaten', 2, 'can'],
    ['3 Stk. Zitronen', 'Zitronen', 3, 'piece'],
    ['7up', '7up', null, null],
    ['2 Glas', 'Glas', 2, 'piece'],
    ['0 Milch', '0 Milch', null, null],
  ])('%j', (input, name, amount, unit) =>
    expect(parseEntry(input)).toEqual({ name, amount, unit }),
  )
})
