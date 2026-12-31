import { expect, it } from 'vitest'
import { germanStates, type GermanState, holidays } from './holidays'

const dateOf = (name: string, year: number, state?: GermanState) =>
  holidays(year, state).find((holiday) => holiday.name === name)?.date

it('finds the days that depend on Easter', () => {
  const mondays = [2024, 2025, 2026, 2027, 2028, 2038, 2049].map((year) => dateOf('Ostermontag', year))
  expect(mondays).toEqual([
    '2024-04-01', '2025-04-21', '2026-04-06', '2027-03-29', '2028-04-17', '2038-04-26', '2049-04-19',
  ])
  expect(dateOf('Karfreitag', 2027)).toBe('2027-03-26')
  expect(dateOf('Christi Himmelfahrt', 2027)).toBe('2027-05-06')
  expect(dateOf('Pfingstmontag', 2027)).toBe('2027-05-17')
  expect(dateOf('Fronleichnam', 2027, 'NW')).toBe('2027-05-27')
})

it('finds the Wednesday before November 23', () => {
  const dates = [2022, 2023, 2024, 2027, 2028].map((year) => dateOf('Buß- und Bettag', year, 'SN'))
  expect(dates).toEqual(['2022-11-16', '2023-11-22', '2024-11-20', '2027-11-17', '2028-11-22'])
})

it('knows how many days each state has', () => {
  expect(holidays(2027)).toHaveLength(9)
  // One of them only once.
  expect(holidays(2028, 'BE')).toHaveLength(11)
  const counts = germanStates.map((state) => [state, holidays(2027, state).length])
  expect(Object.fromEntries(counts)).toEqual({
    BW: 12, BY: 13, BE: 10, BB: 12, HB: 10, HH: 10, HE: 10, MV: 11,
    NI: 10, NW: 11, RP: 11, SL: 12, SN: 11, ST: 11, SH: 10, TH: 11,
  })
})
