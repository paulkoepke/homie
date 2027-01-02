import { expect, it } from 'vitest'
import { addDays, formatDay, formatUntil, isDateString, startOfWeek, toDateString } from './dates'

it('starts the week on Monday', () => {
  expect(startOfWeek('2026-12-28')).toBe('2026-12-28')
  expect(startOfWeek('2027-01-03')).toBe('2026-12-28')
  expect(startOfWeek('2027-01-04')).toBe('2027-01-04')
})

it('adds days across years, leap days and clock changes', () => {
  expect(addDays('2026-12-28', 7)).toBe('2027-01-04')
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  expect(addDays('2027-03-27', 2)).toBe('2027-03-29')
  expect(addDays('2027-10-30', 2)).toBe('2027-11-01')
})

it('says how far away a day is', () => {
  expect(formatUntil('2036-05-10', '2027-01-02')).toBe('in 9 Jahren')
  expect(formatUntil('2028-01-02', '2027-01-02')).toBe('in 1 Jahr')
  expect(formatUntil('2028-01-01', '2027-01-02')).toBe('in 11 Monaten')
  expect(formatUntil('2027-01-03', '2027-01-02')).toBe('in 1 Tag')
})

it('uses the local day, also shortly after midnight', () => {
  expect(toDateString(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01')
})

it('recognizes valid dates only', () => {
  expect(isDateString('2027-01-04')).toBe(true)
  for (const text of [null, '', 'x', '2027-02-30', '2027-1-4']) expect(isDateString(text)).toBe(false)
})

it('names today and tomorrow', () => {
  const label = (date: string) => formatDay(date, '2026-12-31', { weekday: 'long' })
  expect(['2026-12-31', '2027-01-01', '2027-01-02'].map(label)).toEqual([
    'Heute',
    'Morgen',
    'Samstag',
  ])
})
