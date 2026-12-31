import type { GermanState } from '@/lib/holidays'
import { type TaxClass, wageTax } from '@/lib/wage-tax'

// Everything that changes with a new year is here and in wage-tax.ts. Amounts are in cents, rates in
// thousandths of a percent.

export const SALARY_YEAR = 2027
/** Average additional rate of public health insurance, in hundredths of a percent. */
export const AVERAGE_EXTRA_RATE = 290
export const MINI_JOB_LIMIT = 633_00

/** Up to this salary, employees pay lower contributions ("Midijob"). */
const REDUCED_LIMIT = 2_000_00
const REDUCED_FACTOR = 0.7683
const PENSION_LIMIT = 8_850_00
const HEALTH_LIMIT = 6_375_00
// Each paid by the employee and by the employer.
const PENSION_RATE = 9_300
const UNEMPLOYMENT_RATE = 1_300
const HEALTH_RATE = 7_300
const CARE_RATE = 1_800
/** In Saxony, employees pay this much more and employers less. */
const CARE_SAXONY = 500
const CARE_CHILDLESS = 900
const CARE_PER_CHILD = 250

/** Number of children under 25, which counts for the nursing care insurance. */
export type Children = 'none' | 'none-young' | '1' | '2' | '3' | '4' | '5'

export interface SalaryInput {
  /** Per month */
  gross: number
  taxClass: TaxClass
  /** In thousandths, only for tax class 4. */
  factor: number
  state: GermanState
  children: Children
  /** In tenths. */
  childAllowances: number
  churchTax: boolean
  /** Per month */
  taxFree: number
  /** Whether pension and unemployment insurance are paid. */
  hasPension: boolean
  /** Additional rate of the public health insurance, or the monthly price of a private one. */
  health: { extraRate: number } | { privatePrice: number }
}

export interface Contributions {
  pension: number
  unemployment: number
  health: number
  care: number
}

export interface Salary {
  gross: number
  incomeTax: number
  solidarity: number
  churchTax: number
  taxes: number
  employee: Contributions
  contributions: number
  net: number
  employer: Contributions
  /** What the employer pays in total, without small levies such as for sick pay. */
  employerTotal: number
}

const share = (cents: number, rate: number) => Math.round((cents * rate) / 100_000)
const sum = ({ pension, unemployment, health, care }: Contributions) =>
  pension + unemployment + health + care

export const isMiniJob = (gross: number) => gross <= MINI_JOB_LIMIT

/** What is left of a salary per month and per year, with the same salary every month. */
export function netSalary(input: SalaryInput): { month: Salary; year: Salary } {
  const month = salaryFor(input, 1)
  return { month, year: salaryFor(input, 12) }
}

function salaryFor(input: SalaryInput, months: 1 | 12): Salary {
  const gross = input.gross * months
  const { employee, employer } = contributionsOf(input)
  const { incomeTax, solidarity, churchBase } = taxesOf(input, months, employee)
  // Rounded down, as is usual for the church tax.
  const churchRate = input.state === 'BW' || input.state === 'BY' ? 8 : 9
  const churchTax = input.churchTax ? Math.floor((churchBase * churchRate) / 100) : 0

  const taxes = incomeTax + solidarity + churchTax
  const contributions = sum(employee) * months
  return {
    gross,
    incomeTax,
    solidarity,
    churchTax,
    taxes,
    employee: times(employee, months),
    contributions,
    net: gross - taxes - contributions,
    employer: times(employer, months),
    employerTotal: gross + sum(employer) * months,
  }
}

const times = (contributions: Contributions, months: number): Contributions => ({
  pension: contributions.pension * months,
  unemployment: contributions.unemployment * months,
  health: contributions.health * months,
  care: contributions.care * months,
})

function taxesOf(input: SalaryInput, months: 1 | 12, employee: Contributions) {
  // Usually paid by the employer as a flat rate.
  if (isMiniJob(input.gross)) return { incomeTax: 0, solidarity: 0, churchBase: 0 }
  const { health, children } = input
  return wageTax({
    gross: input.gross * months,
    period: months === 1 ? 'month' : 'year',
    taxClass: input.taxClass,
    factor: input.factor,
    childAllowances: input.childAllowances,
    taxFree: input.taxFree * months,
    hasPension: input.hasPension,
    health:
      'extraRate' in health
        ? {
            extraRate: health.extraRate,
            inSaxony: input.state === 'SN',
            childlessSurcharge: children === 'none',
            childDiscounts: childDiscounts(children),
          }
        : { privateCost: employee.health },
  })
}

/** For the second to fifth child. */
const childDiscounts = (children: Children) => Math.max(0, (Number(children) || 0) - 1)

/** Per month */
function contributionsOf(input: SalaryInput): { employee: Contributions; employer: Contributions } {
  const { gross, hasPension, health, children } = input
  const none = { pension: 0, unemployment: 0, health: 0, care: 0 }
  if (isMiniJob(gross)) return { employee: none, employer: none }

  // Below the limit, contributions are paid on less than the salary, by employees even less.
  const isReduced = gross <= REDUCED_LIMIT
  const range = REDUCED_LIMIT - MINI_JOB_LIMIT
  const above = gross - MINI_JOB_LIMIT
  const totalBase = isReduced
    ? Math.round(
        REDUCED_FACTOR * MINI_JOB_LIMIT +
          ((REDUCED_LIMIT - MINI_JOB_LIMIT * REDUCED_FACTOR) / range) * above,
      )
    : gross
  const employeeBase = isReduced ? Math.round((REDUCED_LIMIT / range) * above) : gross

  /** Both pay the same rate, but the employer also what is missing from the employee. */
  const split = (limit: number, rate: number, employeeMore = 0) => {
    const total = 2 * share(Math.min(totalBase, limit), rate)
    const employee = share(Math.min(employeeBase, limit), rate + employeeMore)
    return [employee, total - employee]
  }
  const [pension, employerPension] = hasPension ? split(PENSION_LIMIT, PENSION_RATE) : [0, 0]
  const [unemployment, employerUnemployment] = hasPension
    ? split(PENSION_LIMIT, UNEMPLOYMENT_RATE)
    : [0, 0]

  if ('privatePrice' in health) {
    // Half of the price, but not more than for public insurance.
    const most = share(
      Math.min(gross, HEALTH_LIMIT),
      HEALTH_RATE + AVERAGE_EXTRA_RATE * 5 + CARE_RATE - (input.state === 'SN' ? CARE_SAXONY : 0),
    )
    const subsidy = Math.min(Math.round(health.privatePrice / 2), most)
    return {
      employee: { pension, unemployment, health: health.privatePrice - subsidy, care: 0 },
      employer: {
        pension: employerPension,
        unemployment: employerUnemployment,
        health: subsidy,
        care: 0,
      },
    }
  }

  const [employeeHealth, employerHealth] = split(HEALTH_LIMIT, HEALTH_RATE + health.extraRate * 5)
  const [baseCare, employerCare] = split(
    HEALTH_LIMIT,
    CARE_RATE,
    input.state === 'SN' ? CARE_SAXONY : 0,
  )
  // Only for employees, but on the base of both.
  const careBase = Math.min(totalBase, HEALTH_LIMIT)
  const surcharge = children === 'none' ? share(careBase, CARE_CHILDLESS) : 0
  const discount = share(careBase, CARE_PER_CHILD * childDiscounts(children))
  return {
    employee: {
      pension,
      unemployment,
      health: employeeHealth,
      care: Math.max(0, baseCare + surcharge - discount),
    },
    employer: {
      pension: employerPension,
      unemployment: employerUnemployment,
      health: employerHealth,
      care: employerCare,
    },
  }
}
