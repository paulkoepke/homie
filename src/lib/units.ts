import { Constants, type Database } from '@/lib/database.types'

export type Unit = Database['public']['Enums']['unit']

export const units = Constants.public.Enums.unit

export const unitLabels: Record<Unit, string> = {
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'l',
  piece: 'Stück',
  pack: 'Packung',
  can: 'Dose',
  jar: 'Glas',
  bunch: 'Bund',
  clove: 'Zehe',
  slice: 'Scheibe',
  tbsp: 'EL',
  tsp: 'TL',
  pinch: 'Prise',
}

/**
 * Parses an amount typed with a decimal comma or point. Returns null for empty
 * input and undefined for anything invalid. Three decimals are rejected because
 * "1.000" could mean one or one thousand.
 */
export function parseAmount(input: string): number | null | undefined {
  const text = input.trim()
  if (text === '') return null
  if (!/^\d{1,6}([.,]\d{1,2})?$/.test(text)) return undefined
  const amount = Number(text.replace(',', '.'))
  return amount > 0 ? amount : undefined
}

export function formatAmount(amount: number): string {
  return amount.toLocaleString('de-DE', { maximumFractionDigits: 2, useGrouping: false })
}

const pluralLabels: Partial<Record<Unit, string>> = {
  pack: 'Packungen',
  can: 'Dosen',
  jar: 'Gläser',
  clove: 'Zehen',
  slice: 'Scheiben',
  pinch: 'Prisen',
}

export interface Quantity {
  amount: number | null
  unit: Unit | null
}

export function formatQuantity({ amount, unit }: Quantity): string {
  if (amount === null) return ''
  if (unit === null) return formatAmount(amount)
  const label = (amount > 1 && pluralLabels[unit]) || unitLabels[unit]
  return `${formatAmount(amount)} ${label}`
}

const smallerUnits: Partial<Record<Unit, { unit: Unit; factor: number }>> = {
  kg: { unit: 'g', factor: 1000 },
  l: { unit: 'ml', factor: 1000 },
}
const largerUnits: Partial<Record<Unit, Unit>> = { g: 'kg', ml: 'l' }

/**
 * Adds up amounts of one ingredient. Units that cannot be converted stay side
 * by side, e.g. "400 g + 2 Stück". "etwas" stands for entries without an amount.
 */
export function sumQuantities(quantities: Quantity[]): string {
  const totals = new Map<Unit | null, number>()
  let hasUnspecified = false
  for (const { amount, unit } of quantities) {
    if (amount === null) {
      hasUnspecified = true
      continue
    }
    const smaller = unit && smallerUnits[unit]
    const key = smaller ? smaller.unit : unit
    totals.set(key, (totals.get(key) ?? 0) + amount * (smaller ? smaller.factor : 1))
  }
  const parts = [...totals].map(([unit, amount]) => {
    const larger = unit && largerUnits[unit]
    return larger && amount >= 1000
      ? formatQuantity({ amount: amount / 1000, unit: larger })
      : formatQuantity({ amount, unit })
  })
  if (parts.length > 0 && hasUnspecified) parts.push('etwas')
  return parts.join(' + ')
}

const unitsByWord = new Map<string, Unit>([
  ...units.flatMap((unit) =>
    [unitLabels[unit], pluralLabels[unit]]
      .filter((label) => label !== undefined)
      .map((label): [string, Unit] => [label.toLowerCase(), unit]),
  ),
  ['stk', 'piece'],
  ['pck', 'pack'],
  ['liter', 'l'],
  ['gramm', 'g'],
  ['kilo', 'kg'],
])

/** Splits "2 Packungen Milch" into amount, unit and name. */
export function parseEntry(input: string): Quantity & { name: string } {
  const text = input.trim().replace(/\s+/g, ' ')
  const plain = { name: text, amount: null, unit: null }
  const match = /^(\d+(?:[.,]\d+)?)( ?)(.+)$/.exec(text)
  if (!match) return plain
  const amount = parseAmount(match[1])
  if (!amount) return plain
  const [first, ...others] = match[3].split(' ')
  const unit = unitsByWord.get(first.toLowerCase().replace(/\.$/, ''))
  if (unit && others.length > 0) return { name: others.join(' '), amount, unit }
  // "7up" is a name, "2 Paprika" is two pieces.
  return match[2] ? { name: match[3], amount, unit: 'piece' } : plain
}
