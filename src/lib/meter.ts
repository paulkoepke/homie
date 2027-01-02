import { Constants, type Database } from '@/lib/database.types'
import { addInterval, latestFirst } from '@/lib/dates'
import type { Row } from '@/lib/row'
import { onePerDay } from '@/lib/step-chart'

export type MeterKind = Database['public']['Enums']['meter_kind']
export type MeterReading = Row<'meter_readings'>
export interface Meter extends Row<'meters'> {
  meter_readings: MeterReading[]
}

export type MeterChange =
  | { type: 'save'; meter: Omit<Meter, 'meter_readings'> }
  | { type: 'delete'; id: string }
  | { type: 'save-reading'; reading: MeterReading }
  | { type: 'delete-reading'; id: string }

/** Applying a change twice gives the same result, because it may already be in the loaded data. */
export function applyMeterChange(meters: Meter[], change: MeterChange): Meter[] {
  switch (change.type) {
    case 'save': {
      const known = meters.find(({ id }) => id === change.meter.id)
      const others = meters.filter((meter) => meter !== known)
      return [...others, { ...change.meter, meter_readings: known?.meter_readings ?? [] }]
    }
    case 'delete':
      return meters.filter(({ id }) => id !== change.id)
    case 'save-reading':
      return meters.map((meter) => {
        if (meter.id !== change.reading.meter_id) return meter
        const others = meter.meter_readings.filter(({ id }) => id !== change.reading.id)
        return { ...meter, meter_readings: [...others, change.reading] }
      })
    case 'delete-reading':
      return meters.map((meter) => ({
        ...meter,
        meter_readings: meter.meter_readings.filter(({ id }) => id !== change.id),
      }))
  }
}

export const meterKinds = Constants.public.Enums.meter_kind

export const kindLabels: Record<MeterKind, string> = {
  electricity: 'Strom',
  gas: 'Gas',
  water: 'Wasser',
  hot_water: 'Warmwasser',
  heat: 'Wärme',
  other: 'Sonstiges',
}

/** The units to choose from, the first is preselected. Other meters have any. */
export const kindUnits: Record<MeterKind, string[]> = {
  electricity: ['kWh'],
  gas: ['m³'],
  water: ['m³'],
  hot_water: ['m³'],
  heat: ['kWh', 'MWh'],
  other: [],
}

export const isHeating = (kind: MeterKind) => kind === 'gas' || kind === 'heat'

/**
 * How heating is spread over the months, in thousandths of a year. These are the degree day numbers
 * of VDI 2067, which are also used to split heating bills when someone moves. June to August have 40 together.
 */
const DEGREE_DAYS = [170, 150, 130, 80, 40, 40 / 3, 40 / 3, 40 / 3, 30, 80, 120, 160]
const DAYS_PER_YEAR = 365

/** Less than this is too little to tell anything about a year. */
const MIN_DAYS = 14
const MIN_WEIGHT = 0.02
/** Below a quarter of a year's consumption, a projection is rough. */
const ROUGH_WEIGHT = 0.25

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
const earlier = (a: string, b: string) => (a < b ? a : b)
const later = (a: string, b: string) => (a > b ? a : b)
const monthOf = (date: string) => `${date.slice(0, 7)}-01`
const nextMonth = (month: string) => addInterval(month, 1, 'month')

/** The share of a year's consumption that is expected from one day until before the other. */
export function yearShare(
  { seasonal, even_share }: Pick<Meter, 'seasonal' | 'even_share'>,
  from: string,
  to: string,
): number {
  if (from >= to) return 0
  const evenly = daysBetween(from, to) / DAYS_PER_YEAR
  if (!seasonal) return evenly
  let heating = 0
  for (let month = monthOf(from); month < to; month = nextMonth(month)) {
    const end = nextMonth(month)
    const days = daysBetween(later(from, month), earlier(to, end))
    heating += (DEGREE_DAYS[Number(month.slice(5, 7)) - 1] / 1000) * (days / daysBetween(month, end))
  }
  const even = even_share / 100
  return even * evenly + (1 - even) * heating
}

/** Turns what the meter shows into the unit of the bill, which is another one for gas. */
function conversion({ kind, calorific_value, state_number }: Meter): number | undefined {
  if (kind !== 'gas') return 1
  return calorific_value && state_number ? calorific_value * state_number : undefined
}

/** The unit of the consumption. Without the values from the bill, gas stays in cubic meters. */
export const consumptionUnit = (meter: Meter) =>
  meter.kind === 'gas' && conversion(meter) !== undefined ? 'kWh' : meter.unit

/** The unit the price is for. */
export const priceUnit = ({ kind, unit }: Pick<Meter, 'kind' | 'unit'>) =>
  kind === 'gas' ? 'kWh' : unit

/** From old to new, with one reading per day. */
export const sortReadings = (readings: MeterReading[]) => onePerDay(latestFirst(readings))

/** Where the counting goes on after a reading. */
export const continuesAt = ({ value, new_start }: MeterReading) => new_start ?? value

export interface Span {
  from: string
  /** Not included, the reading of this day is the end. */
  to: string
  amount: number
}

/** The consumption between two readings each, without those where the meter went backwards. */
export function readingSpans(meter: Meter): Span[] {
  const readings = sortReadings(meter.meter_readings)
  const factor = conversion(meter) ?? 1
  return readings.slice(1).flatMap((reading, index) => {
    const amount = reading.value - continuesAt(readings[index])
    return amount < 0
      ? []
      : [{ from: readings[index].date, to: reading.date, amount: amount * factor }]
  })
}

/** What was consumed from one day until before the other, and which share of a year is known of it. */
function consumedBetween(meter: Meter, spans: Span[], from: string, to: string) {
  let amount = 0
  let weight = 0
  let days = 0
  for (const span of spans) {
    const [start, end] = [later(from, span.from), earlier(to, span.to)]
    if (start >= end) continue
    const part = yearShare(meter, start, end)
    amount += span.amount * (part / yearShare(meter, span.from, span.to))
    weight += part
    days += daysBetween(start, end)
  }
  return { amount, weight, days }
}

export interface MonthConsumption {
  /** The first day. */
  month: string
  amount: number
  /** Whether the readings cover all of it. */
  complete: boolean
  /** Whether it was split from readings that are not from the turn of the month. */
  estimated: boolean
}

/** "unvollständig", "geschätzt" or nothing. */
export const monthNote = ({ complete, estimated }: MonthConsumption) =>
  !complete ? 'unvollständig' : estimated ? 'geschätzt' : undefined

/** The consumption of every month with readings, from old to new. */
export function monthlyConsumption(meter: Meter): MonthConsumption[] {
  const spans = readingSpans(meter)
  const first = spans.at(0)
  const last = spans.at(-1)
  if (!first || !last) return []
  const readingDates = meter.meter_readings.map(({ date }) => date)
  // The evening of the last day is as good as the morning of the first.
  const wasRead = (day: string) =>
    readingDates.some((date) => Math.abs(daysBetween(date, day)) <= 1)

  const months: MonthConsumption[] = []
  for (let month = monthOf(first.from); month < last.to; month = nextMonth(month)) {
    const end = nextMonth(month)
    const { amount, days } = consumedBetween(meter, spans, month, end)
    if (days === 0) continue
    months.push({
      month,
      amount,
      complete: days >= daysBetween(month, end) - 1,
      estimated: !wasRead(month) || !wasRead(end),
    })
  }
  return months
}

/** The consumption per day since the reading before the last one. */
export function currentConsumption(meter: Meter): (Span & { perDay: number }) | undefined {
  const span = readingSpans(meter).at(-1)
  return span && { ...span, perDay: span.amount / daysBetween(span.from, span.to) }
}

/** The change in percent to the same time a year before, of up to a year. */
export function yearComparison(meter: Meter): { percent: number; from: string; to: string } | undefined {
  const spans = readingSpans(meter)
  const first = spans.at(0)
  const last = spans.at(-1)
  if (!first || !last) return undefined
  const yearBefore = (date: string) => addInterval(date, -1, 'year')
  const to = last.to
  const from = later(yearBefore(to), addInterval(first.from, 1, 'year'))
  if (daysBetween(from, to) < 28) return undefined
  const now = consumedBetween(meter, spans, from, to)
  const before = consumedBetween(meter, spans, yearBefore(from), yearBefore(to))
  // With a gap, the two would not be comparable.
  const isCovered = now.days >= daysBetween(from, to) && before.days >= daysBetween(yearBefore(from), yearBefore(to))
  if (!isCovered || before.amount === 0) return undefined
  return { percent: (now.amount / before.amount - 1) * 100, from, to }
}

export interface Projection {
  /** The year of the bill, from the first day until before the other. */
  from: string
  to: string
  amount: number
  /** Based on little data. */
  rough: boolean
  /** Only with a price. */
  cost?: number
  /** What the monthly installments leave over, negative for a back payment. Only with both. */
  balance?: number
}

/** The year of the bill that contains the day. */
export function billingYear(start: string | null, today: string): { from: string; to: string } {
  const first = start ?? `${today.slice(0, 4)}-01-01`
  const years = Number(today.slice(0, 4)) - Number(first.slice(0, 4))
  const count = addInterval(first, years, 'year') <= today ? years : years - 1
  return { from: addInterval(first, count, 'year'), to: addInterval(first, count + 1, 'year') }
}

/**
 * The expected consumption of the current year of the bill: what the readings say, and for the rest
 * of it as much as in the last twelve months with readings. Undefined without enough of them.
 */
export function projectYear(meter: Meter, today: string): Projection | undefined {
  const spans = readingSpans(meter)
  const last = spans.at(-1)
  if (!last) return undefined
  const recent = consumedBetween(meter, spans, addInterval(last.to, -1, 'year'), last.to)
  if (recent.days < MIN_DAYS || recent.weight < MIN_WEIGHT) return undefined

  const { from, to } = billingYear(meter.billing_start, today)
  const known = consumedBetween(meter, spans, from, to)
  const openWeight = Math.max(yearShare(meter, from, to) - known.weight, 0)
  const amount = known.amount + (recent.amount / recent.weight) * openWeight
  const projection = { from, to, amount, rough: recent.weight < ROUGH_WEIGHT }
  if (meter.unit_price === null || conversion(meter) === undefined) return projection

  const cost = amount * meter.unit_price + (meter.base_price ?? 0) * 12
  return {
    ...projection,
    cost,
    balance: meter.installment === null ? undefined : meter.installment * 12 - cost,
  }
}

/**
 * Reads "12.345,678". A point before three digits separates thousands, unless switched off.
 * Returns null for empty input and undefined for anything invalid.
 */
export function parseNumber(input: string, thousands = true): number | null | undefined {
  const text = input.replace(/\s/g, '')
  if (text === '') return null
  if (thousands && /^[1-9]\d{0,2}(\.\d{3})+(,\d{1,3})?$/.test(text)) {
    return Number(text.replaceAll('.', '').replace(',', '.'))
  }
  return /^\d{1,9}([.,]\d{1,4})?$/.test(text) ? Number(text.replace(',', '.')) : undefined
}

/** For input fields, without losing decimals. */
export const formatNumber = (value: number | null) =>
  value?.toLocaleString('de-DE', { maximumFractionDigits: 4, useGrouping: false }) ?? ''

/** "12.345,6 kWh", as the meter shows it. */
export const formatReading = (value: number, unit: string) =>
  `${value.toLocaleString('de-DE', { maximumFractionDigits: 3 })} ${unit}`

/** "1.235 kWh", "12,3 m³" or "0,12 m³", with fewer decimals the larger it is. */
export function formatConsumption(amount: number, unit: string): string {
  const maximumFractionDigits = amount >= 100 ? 0 : amount >= 10 ? 1 : 2
  return `${amount.toLocaleString('de-DE', { maximumFractionDigits })} ${unit}`
}

/** "rund 120 € Nachzahlung" */
export function formatBalance(balance: number): string {
  const euros = Math.round(Math.abs(balance))
  if (euros === 0) return 'Abschlag passt genau'
  return `rund ${euros.toLocaleString('de-DE')} € ${balance < 0 ? 'Nachzahlung' : 'Guthaben'}`
}
