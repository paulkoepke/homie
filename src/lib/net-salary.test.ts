import { expect, it } from 'vitest'
import { netSalary, type SalaryInput } from './net-salary'

const input: SalaryInput = {
  gross: 4_000_00,
  taxClass: 1,
  factor: 1000,
  state: 'BE',
  children: 'none',
  childAllowances: 0,
  churchTax: false,
  taxFree: 0,
  hasPension: true,
  health: { extraRate: 290 },
}

it('takes taxes and contributions off the salary', () => {
  const { month, year } = netSalary(input)
  expect(month.employee).toEqual({ pension: 372_00, unemployment: 52_00, health: 350_00, care: 108_00 })
  expect(month.employer).toEqual({ pension: 372_00, unemployment: 52_00, health: 350_00, care: 72_00 })
  expect(month.net).toBe(4_000_00 - month.incomeTax - 882_00)
  expect(month.employerTotal).toBe(4_846_00)
  expect(year.gross).toBe(48_000_00)
  expect(year.contributions).toBe(882_00 * 12)
})

it('stops at the limits of 2027', () => {
  const { employee } = netSalary({ ...input, gross: 10_000_00 }).month
  expect(employee).toEqual({ pension: 823_05, unemployment: 115_05, health: 557_81, care: 172_13 })
})

it('lowers the nursing care insurance with children and raises it in Saxony', () => {
  const care = (change: Partial<SalaryInput>) => netSalary({ ...input, ...change }).month.employee.care
  expect(care({ children: 'none-young' })).toBe(72_00)
  expect(care({ children: '1' })).toBe(72_00)
  expect(care({ children: '2' })).toBe(62_00)
  expect(care({ children: '5' })).toBe(32_00)
  expect(care({ state: 'SN', children: '1' })).toBe(92_00)
  expect(netSalary({ ...input, state: 'SN' }).month.employer.care).toBe(52_00)
})

it('knows the two rates of the church tax', () => {
  const tax = (change: Partial<SalaryInput>) =>
    netSalary({ ...input, churchTax: true, ...change }).month
  const { incomeTax } = netSalary(input).month
  expect(tax({}).churchTax).toBe(Math.floor(incomeTax * 0.09))
  expect(tax({ state: 'BY' }).churchTax).toBe(Math.floor(incomeTax * 0.08))
})

it('takes nothing off a mini job and little just above it', () => {
  expect(netSalary({ ...input, gross: 633_00 }).month.net).toBe(633_00)
  const { month } = netSalary({ ...input, gross: 633_01, children: '1' })
  expect(month.contributions).toBeLessThan(1_00)
  // The employer pays for both.
  expect(month.employerTotal).toBeGreaterThan(800_00)
  // The reduction ends without a step.
  const at = (gross: number) => netSalary({ ...input, gross }).month.contributions
  expect(at(2_000_01) - at(2_000_00)).toBeLessThanOrEqual(2)
})

it('splits a private health insurance up to the limit', () => {
  const health = (gross: number, privatePrice: number) => {
    const { employee, employer } = netSalary({ ...input, gross, health: { privatePrice } }).month
    return [employee.health, employer.health, employee.care]
  }
  expect(health(7_500_00, 600_00)).toEqual([300_00, 300_00, 0])
  expect(health(7_500_00, 1_500_00)).toEqual([827_44, 672_56, 0])
})
