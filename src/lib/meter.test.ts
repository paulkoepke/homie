import { describe, expect, it } from 'vitest'
import {
  applyMeterChange,
  billingYear,
  currentConsumption,
  formatBalance,
  formatConsumption,
  type Meter,
  type MeterReading,
  monthlyConsumption,
  parseNumber,
  projectYear,
  readingSpans,
  yearComparison,
  yearShare,
} from './meter'

const created_at = '2027-01-01T00:00:00Z'
const reading = (date: string, value: number, new_start: number | null = null): MeterReading => ({
  id: date,
  meter_id: 'm',
  date,
  value,
  new_start,
  created_at,
})
const meter = (readings: MeterReading[], values: Partial<Meter> = {}): Meter => ({
  id: 'm',
  name: 'Strom',
  kind: 'electricity',
  unit: 'kWh',
  number: '',
  seasonal: false,
  even_share: 0,
  calorific_value: null,
  state_number: null,
  unit_price: null,
  base_price: null,
  installment: null,
  billing_start: null,
  remind_day: null,
  created_at,
  meter_readings: readings,
  ...values,
})
const heat = { kind: 'heat', seasonal: true } as const

describe('yearShare', () => {
  it('adds up to a year in both ways', () => {
    for (const seasonal of [true, false]) {
      expect(yearShare({ seasonal, even_share: 18 }, '2026-01-01', '2027-01-01')).toBeCloseTo(1)
      expect(yearShare({ seasonal, even_share: 0 }, '2026-04-15', '2027-04-15')).toBeCloseTo(1)
    }
  })

  it('follows the degree days', () => {
    const share = (from: string, to: string, even_share = 0) =>
      yearShare({ seasonal: true, even_share }, from, to)
    expect(share('2026-10-01', '2027-01-01')).toBeCloseTo(0.36)
    expect(share('2026-06-01', '2026-09-01')).toBeCloseTo(0.04)
    expect(share('2026-11-16', '2026-12-01')).toBeCloseTo(0.06)
    expect(share('2026-06-01', '2026-09-01', 100)).toBeCloseTo(92 / 365)
    expect(share('2026-06-01', '2026-06-01')).toBe(0)
  })
})

describe('readings', () => {
  it('go on with the start of the new meter after an exchange', () => {
    const spans = readingSpans(
      meter([reading('2026-03-01', 50), reading('2026-01-01', 900), reading('2026-02-01', 1000, 10)]),
    )
    expect(spans.map(({ amount }) => amount)).toEqual([100, 40])
  })

  it('that went backwards are left out', () => {
    const entries = [reading('2026-01-01', 100), reading('2026-02-01', 50), reading('2026-03-01', 80)]
    expect(readingSpans(meter(entries))).toEqual([{ from: '2026-02-01', to: '2026-03-01', amount: 30 }])
  })

  it('are converted for gas with the values from the bill', () => {
    const entries = [reading('2026-01-01', 0), reading('2026-02-01', 100)]
    const gas = { kind: 'gas', unit: 'm³' } as const
    expect(readingSpans(meter(entries, gas))[0].amount).toBe(100)
    const factors = { calorific_value: 11.2, state_number: 0.95 }
    expect(readingSpans(meter(entries, { ...gas, ...factors }))[0].amount).toBeCloseTo(1064)
  })

  it('give the consumption per day', () => {
    const entries = [reading('2026-01-01', 0), reading('2026-01-11', 50), reading('2026-01-21', 130)]
    expect(currentConsumption(meter(entries))).toMatchObject({ from: '2026-01-11', perDay: 8 })
    expect(currentConsumption(meter([reading('2026-01-01', 5)]))).toBeUndefined()
  })
})

describe('monthlyConsumption', () => {
  it('splits what lies across months and keeps the sum', () => {
    const entries = [reading('2026-01-01', 0), reading('2026-02-01', 310), reading('2026-04-11', 1000)]
    const months = monthlyConsumption(meter(entries))
    expect(months.map(({ amount }) => Math.round(amount))).toEqual([310, 280, 310, 100])
    expect(months.map(({ estimated }) => estimated)).toEqual([false, true, true, true])
    expect(months.map(({ complete }) => complete)).toEqual([true, true, true, false])
  })

  it('gives the winter more', () => {
    const entries = [reading('2026-01-01', 0), reading('2027-01-01', 10_000)]
    const months = monthlyConsumption(meter(entries, heat))
    expect(Math.round(months[0].amount)).toBe(1700)
    expect(Math.round(months[6].amount)).toBe(133)
    expect(months.reduce((sum, { amount }) => sum + amount, 0)).toBeCloseTo(10_000)
  })

  it('accepts the evening of the last day', () => {
    const entries = [reading('2025-12-31', 0), reading('2026-01-31', 310)]
    expect(monthlyConsumption(meter(entries)).at(-1)).toMatchObject({ complete: true, estimated: false })
  })
})

describe('billingYear', () => {
  it('starts on the same day every year', () => {
    expect(billingYear(null, '2027-01-02')).toEqual({ from: '2027-01-01', to: '2028-01-01' })
    expect(billingYear('2024-10-01', '2027-01-02')).toEqual({ from: '2026-10-01', to: '2027-10-01' })
    expect(billingYear('2024-10-01', '2027-10-01').from).toBe('2027-10-01')
  })
})

describe('projectYear', () => {
  const winter = [reading('2026-10-01', 0), reading('2027-01-01', 3000)]
  const billing_start = '2026-10-01'

  it('does not take the winter for the whole year', () => {
    const even = projectYear(meter(winter, { billing_start }), '2027-01-02')
    const seasonal = projectYear(meter(winter, { ...heat, billing_start }), '2027-01-02')
    expect(even?.amount).toBeCloseTo(11902, 0)
    expect(seasonal?.amount).toBeCloseTo(8333, 0)
  })

  it('takes what is known from the readings', () => {
    const entries = [
      reading('2025-01-01', 0),
      reading('2026-01-01', 3650),
      reading('2026-07-02', 3650 + 182),
      reading('2027-01-01', 3650 + 182 + 183),
    ]
    expect(projectYear(meter(entries), '2026-12-31')?.amount).toBeCloseTo(365)
    expect(projectYear(meter(entries), '2027-01-02')?.amount).toBeCloseTo(365)
  })

  it('calculates the bill', () => {
    const entries = [reading('2026-01-01', 0), reading('2027-01-01', 3650)]
    const prices = { unit_price: 0.3, base_price: 10, installment: 90 }
    const projection = projectYear(meter(entries, prices), '2027-01-02')
    expect(projection?.cost).toBeCloseTo(1215)
    expect(projection?.balance).toBeCloseTo(-135)
    expect(projection?.rough).toBe(false)
  })

  it('has no cost for gas without the values from the bill', () => {
    const gas = meter(winter, { kind: 'gas', unit: 'm³', unit_price: 0.1, installment: 90 })
    expect(projectYear(gas, '2027-01-02')).not.toHaveProperty('cost')
  })

  it('needs some data', () => {
    expect(projectYear(meter([]), '2027-01-02')).toBeUndefined()
    const week = [reading('2026-12-20', 0), reading('2026-12-27', 50)]
    expect(projectYear(meter(week), '2027-01-02')).toBeUndefined()
    const summer = [reading('2026-07-01', 0), reading('2026-07-20', 50)]
    expect(projectYear(meter(summer, heat), '2027-01-02')).toBeUndefined()
    const month = [reading('2026-12-01', 0), reading('2026-12-31', 50)]
    expect(projectYear(meter(month), '2027-01-02')?.rough).toBe(true)
  })
})

it('compares with the same time a year before', () => {
  const entries = [reading('2025-01-01', 0), reading('2026-01-01', 1000), reading('2026-07-01', 1400)]
  const result = yearComparison(meter(entries))
  expect(result).toMatchObject({ from: '2026-01-01', to: '2026-07-01' })
  expect(result?.percent).toBeCloseTo((400 / ((1000 * 181) / 365) - 1) * 100)
  expect(yearComparison(meter(entries.slice(1)))).toBeUndefined()
})

it('reads numbers as they are typed', () => {
  expect(parseNumber('12345,678')).toBe(12345.678)
  expect(parseNumber('12.345,6')).toBe(12345.6)
  expect(parseNumber('12.345')).toBe(12345)
  expect(parseNumber('11.234', false)).toBe(11.234)
  expect(parseNumber('0.9567')).toBe(0.9567)
  expect(parseNumber(' ')).toBeNull()
  expect(parseNumber('-5')).toBeUndefined()
  expect(parseNumber('1,2,3')).toBeUndefined()
})

it('formats amounts', () => {
  expect(formatConsumption(1234.5, 'kWh')).toBe('1.235 kWh')
  expect(formatConsumption(0.123, 'm³')).toBe('0,12 m³')
  expect(formatBalance(-120.4)).toBe('rund 120 € Nachzahlung')
  expect(formatBalance(80)).toBe('rund 80 € Guthaben')
})

it('gives the same result when a change is applied twice', () => {
  const start = [meter([reading('2026-01-01', 0), reading('2026-02-01', 5)])]
  const { meter_readings: _, ...row } = start[0]
  for (const change of [
    { type: 'save', meter: { ...row, id: 'new' } },
    { type: 'save', meter: { ...row, name: 'Neu' } },
    { type: 'save-reading', reading: reading('2026-03-01', 9) },
    { type: 'save-reading', reading: reading('2026-02-01', 9) },
    { type: 'delete', id: 'm' },
    { type: 'delete-reading', id: '2026-02-01' },
  ] as const) {
    const once = applyMeterChange(start, change)
    expect(once).not.toEqual(start)
    expect(applyMeterChange(once, change)).toEqual(once)
  }
})
