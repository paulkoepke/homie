// The official plan of the Federal Ministry of Finance for wage tax ("Programmablaufplan 2026"),
// without pensions, bonuses and the relief for people over 64. The names in brackets are from there.
// Employers have to use it in 2027 as well, until the plan for 2027 is published:
// https://www.bundesfinanzministerium.de/Web/DE/Themen/Steuern/Steuerarten/Lohnsteuer/Programmablaufplan/programmablaufplan.html
// It rounds down a lot, so everything is in whole cents or euros and rates are whole numbers.

export type TaxClass = 1 | 2 | 3 | 4 | 5 | 6

export interface WageTaxInput {
  /** In cents, for the period. */
  gross: number
  period: 'month' | 'year'
  taxClass: TaxClass
  /** In thousandths, only for tax class 4. */
  factor: number
  /** In tenths. */
  childAllowances: number
  /** What the tax office entered as tax-free, in cents for the period. */
  taxFree: number
  /** Whether pension and unemployment insurance are paid. */
  hasPension: boolean
  /** Public health insurance, or the monthly cost of a private one without the subsidy, in cents. */
  health:
    | {
        /** Additional rate in hundredths of a percent. */
        extraRate: number
        inSaxony: boolean
        childlessSurcharge: boolean
        /** For the second to fifth child, 0 to 4. */
        childDiscounts: number
      }
    | { privateCost: number }
}

/** In cents, for the period. */
export interface WageTax {
  incomeTax: number
  solidarity: number
  /** What the church tax is a percentage of. */
  churchBase: number
}

// MPARA, in euros
const PENSION_LIMIT = 101_400
const HEALTH_LIMIT = 69_750
const TAX_FREE = 12_348
const SOLIDARITY_FREE = 20_350
const CLASS_5_LIMITS = [14_071, 34_939, 222_260]
// MZTABFB
const EMPLOYEE_ALLOWANCE = 1_230
const SPECIAL_ALLOWANCE = 36
const SINGLE_PARENT_ALLOWANCE = 4_260
const CHILD_ALLOWANCE = 9_756
// MVSPHB
const UNEMPLOYMENT_LIMIT = 1_900

/** A share of cents, with the rate in thousandths of a percent. */
const share = (cents: number, rate: number) => Math.floor((cents * rate) / 100_000)
const euros = (cents: number) => Math.floor(cents / 100)
const eurosUp = (cents: number) => Math.ceil(cents / 100)

export function wageTax(input: WageTaxInput): WageTax {
  const { taxClass, childAllowances } = input
  const periods = input.period === 'month' ? 12 : 1
  const factor = taxClass === 4 ? input.factor : 1000
  const splitting = taxClass === 3 ? 2 : 1

  // MRE4JL, MRE4ABZ
  const yearGross = input.gross * periods
  const income = Math.max(0, yearGross - input.taxFree * periods)

  const allowances = tableAllowances(taxClass, income) + insuranceAllowance(input, yearGross)
  const yearTax = (childAllowance: number) => {
    const taxable = income - (allowances + childAllowance) * 100
    const tax = taxable < 100 ? 0 : taxOf(Math.floor(taxable / 100 / splitting), taxClass)
    return Math.floor((tax * splitting * factor) / 1000)
  }
  const perPeriod = (cents: number) => Math.floor(cents / periods)

  // Children only lower the solidarity surcharge and the church tax.
  const perChild = taxClass <= 3 ? CHILD_ALLOWANCE : taxClass === 4 ? CHILD_ALLOWANCE / 2 : 0
  const baseTax = yearTax(Math.floor((childAllowances * perChild) / 10))

  return {
    incomeTax: perPeriod(yearTax(0) * 100),
    solidarity: perPeriod(solidarity(baseTax, SOLIDARITY_FREE * splitting)),
    churchBase: perPeriod(baseTax * 100),
  }
}

/** MZTABFB, in euros */
function tableAllowances(taxClass: TaxClass, income: number): number {
  if (taxClass === 6) return 0
  return (
    Math.min(eurosUp(income), EMPLOYEE_ALLOWANCE) +
    SPECIAL_ALLOWANCE +
    (taxClass === 2 ? SINGLE_PARENT_ALLOWANCE : 0)
  )
}

/** UPEVP, MVSPKVPV and MVSPHB, in euros */
function insuranceAllowance({ taxClass, hasPension, health }: WageTaxInput, gross: number): number {
  const pensionBase = hasPension ? Math.min(gross, PENSION_LIMIT * 100) : 0
  const pension = share(pensionBase, 9_300)
  const healthCost = healthAllowance(taxClass, health, gross)
  const allowance = eurosUp(healthCost + pension)
  if (!hasPension || taxClass === 6) return allowance
  const others = Math.min(share(pensionBase, 1_300) + healthCost, UNEMPLOYMENT_LIMIT * 100)
  return Math.max(allowance, eurosUp(pension + others))
}

function healthAllowance(taxClass: TaxClass, health: WageTaxInput['health'], gross: number): number {
  if ('privateCost' in health) return taxClass === 6 ? 0 : Math.max(0, health.privateCost * 12)
  const healthRate = 7_000 + health.extraRate * 5
  const careRate =
    (health.inSaxony ? 2_300 : 1_800) +
    (health.childlessSurcharge ? 600 : -250 * health.childDiscounts)
  return share(Math.min(gross, HEALTH_LIMIT * 100), healthRate + careRate)
}

const taxOf = (taxable: number, taxClass: TaxClass) =>
  taxClass < 5 ? incomeTax(taxable) : taxWithoutAllowance(taxable)

/** UPTAB26: the tariff of § 32a EStG, in euros */
function incomeTax(taxable: number): number {
  if (taxable <= TAX_FREE) return 0
  if (taxable < 17_800) {
    const y = taxable - TAX_FREE
    return Math.floor(((91_451 * y + 1_400_000_000) * y) / 10_000_000_000)
  }
  if (taxable < 69_879) {
    const y = taxable - 17_799
    return Math.floor(((1_731 * y + 239_700_000) * y + 1_034_870_000_000) / 1_000_000_000)
  }
  if (taxable < 277_826) return euros(taxable * 42 - 1_113_563)
  return euros(taxable * 45 - 1_947_038)
}

/** MST5_6: tax classes 5 and 6 */
function taxWithoutAllowance(taxable: number): number {
  const [first, second, third] = CLASS_5_LIMITS
  if (taxable > third) {
    const tax = euros(taxForClass5(second) * 100 + (third - second) * 42)
    return euros(tax * 100 + (taxable - third) * 45)
  }
  if (taxable > second) return euros(taxForClass5(second) * 100 + (taxable - second) * 42)
  const tax = taxForClass5(taxable)
  if (taxable <= first) return tax
  return Math.min(tax, euros(taxForClass5(first) * 100 + (taxable - first) * 42))
}

/** UP5_6 */
function taxForClass5(taxable: number): number {
  const difference =
    incomeTax(Math.floor(taxable * 1.25)) - incomeTax(Math.floor(taxable * 0.75))
  return Math.max(difference * 2, euros(taxable * 14))
}

/** MSOLZ: from the tax in euros to cents */
function solidarity(tax: number, free: number): number {
  if (tax <= free) return 0
  return Math.min(Math.floor((tax * 11) / 2), Math.floor(((tax - free) * 119) / 10))
}
