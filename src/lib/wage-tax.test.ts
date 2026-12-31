import { expect, it } from 'vitest'
import { type TaxClass, wageTax, type WageTaxInput } from './wage-tax'

const classes: TaxClass[] = [1, 2, 3, 4, 5, 6]
const base: WageTaxInput = {
  gross: 0,
  period: 'year',
  taxClass: 1,
  factor: 1000,
  childAllowances: 0,
  taxFree: 0,
  hasPension: true,
  health: { extraRate: 290, inSaxony: false, childlessSurcharge: true, childDiscounts: 0 },
}

// From the test tables at the end of the official plan.
it.each([
  [10_000, [0, 0, 0, 0, 922, 1_117]],
  [17_500, [51, 0, 0, 51, 1_778, 1_956]],
  [30_000, [2_248, 1_230, 0, 2_248, 5_588, 6_120]],
  [50_000, [6_788, 5_580, 2_810, 6_788, 12_010, 12_542]],
  [70_000, [12_220, 10_835, 6_952, 12_220, 18_729, 19_260]],
  [110_000, [27_393, 25_779, 18_252, 27_393, 34_302, 34_834]],
])('matches the general table for %i €', (gross, expected) => {
  const taxes = classes.map((taxClass) => {
    const health = {
      extraRate: 290,
      inSaxony: false,
      childlessSurcharge: taxClass !== 2,
      childDiscounts: 0,
    }
    return wageTax({ ...base, gross: gross * 100, taxClass, health }).incomeTax / 100
  })
  expect(taxes).toEqual(expected)
})

it.each([
  [15_000, [0, 0, 0, 0, 1_418, 2_359]],
  [40_000, [5_710, 4_464, 1_420, 5_710, 10_529, 12_573]],
  [110_000, [33_020, 31_231, 22_062, 33_020, 39_929, 41_973]],
])('matches the table without public insurance for %i €', (gross, expected) => {
  const taxes = classes.map((taxClass) => {
    const health = { privateCost: taxClass === 3 ? 500_00 : 300_00 }
    return wageTax({ ...base, gross: gross * 100, taxClass, hasPension: false, health }).incomeTax / 100
  })
  expect(taxes).toEqual(expected)
})

it('only uses children for the solidarity surcharge and the church tax', () => {
  const alone = wageTax({ ...base, gross: 110_000_00 })
  const parent = wageTax({ ...base, gross: 110_000_00, childAllowances: 10 })
  expect(alone.solidarity).toBeGreaterThan(0)
  expect(parent.incomeTax).toBe(alone.incomeTax)
  expect(parent.solidarity).toBeLessThan(alone.solidarity)
  expect(parent.churchBase).toBeLessThan(alone.churchBase)
})
