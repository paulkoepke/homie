import { expect, it } from 'vitest'
import {
  allowanceFor,
  applyVacationChange,
  daysPerYear,
  findOverlap,
  isValidPeriod,
  monthDays,
  parseDays,
  type Vacation,
  vacationBalance,
  type VacationPerson,
  vacationsOn,
} from './vacation'

const created_at = '2027-01-01T00:00:00Z'
const vacation = (start_date: string, end_date: string, more: Partial<Vacation> = {}): Vacation => ({
  id: start_date,
  person_id: 'anna',
  title: '',
  start_date,
  end_date,
  half_start: false,
  half_end: false,
  created_at,
  ...more,
})
const anna: VacationPerson = {
  id: 'anna',
  name: 'Anna',
  color: 'blue',
  user_id: null,
  created_at,
  vacation_allowances: [{ person_id: 'anna', year: 2027, days: 30, carried_over: 2.5 }],
  vacations: [vacation('2027-05-03', '2027-05-07')],
}
const ben: VacationPerson = { ...anna, id: 'ben', name: 'Ben', vacation_allowances: [], vacations: [] }
const people = [anna, ben]

it('gives the same result when a change is applied twice', () => {
  const { vacation_allowances: _, vacations: __, ...row } = anna
  for (const change of [
    { type: 'save-person', person: { ...row, id: 'cleo' } },
    { type: 'save-person', person: { ...row, name: 'Anne' } },
    { type: 'delete-person', id: 'ben' },
    { type: 'save-allowance', allowance: { person_id: 'anna', year: 2027, days: 28, carried_over: 0 } },
    { type: 'save', vacation: vacation('2027-08-02', '2027-08-06') },
    { type: 'save', vacation: { ...anna.vacations[0], person_id: 'ben' } },
    { type: 'delete', id: '2027-05-03' },
  ] as const) {
    const once = applyVacationChange(people, change)
    expect(once).not.toEqual(people)
    expect(applyVacationChange(once, change)).toEqual(once)
  }
})

it('keeps the vacations when a person is renamed', () => {
  const { vacation_allowances: _, vacations: __, ...row } = anna
  const [renamed] = applyVacationChange(people, { type: 'save-person', person: { ...row, name: 'Anne' } })
  expect(renamed).toEqual({ ...anna, name: 'Anne' })
})

it('does not count weekends and holidays', () => {
  // Ascension Day is on Thursday, May 6.
  expect(daysPerYear(vacation('2027-05-01', '2027-05-09'))).toEqual([{ year: 2027, days: 4 }])
  expect(daysPerYear(vacation('2027-03-08', '2027-03-08'), 'BE')).toEqual([{ year: 2027, days: 0 }])
  expect(daysPerYear(vacation('2027-03-08', '2027-03-08'), 'BY')).toEqual([{ year: 2027, days: 1 }])
})

it('counts half days, but not on a day that is free anyway', () => {
  const days = (start: string, end: string, more: Partial<Vacation>) =>
    daysPerYear(vacation(start, end, more))[0].days
  expect(days('2027-12-20', '2027-12-24', { half_end: true })).toBe(4.5)
  expect(days('2027-12-24', '2027-12-24', { half_start: true })).toBe(0.5)
  expect(days('2027-12-20', '2027-12-25', { half_end: true })).toBe(5)
})

it('splits a vacation over New Year', () => {
  expect(daysPerYear(vacation('2026-12-28', '2027-01-05'))).toEqual([
    { year: 2026, days: 4 },
    { year: 2027, days: 2 },
  ])
})

it('knows what is left', () => {
  expect(vacationBalance(anna, 2027)).toEqual({ planned: 4, total: 32.5, left: 28.5 })
  expect(vacationBalance(ben, 2027)).toEqual({ planned: 0 })
})

it('takes the days of the last known year, without what was carried over', () => {
  expect(allowanceFor(anna, 2029)).toEqual({ days: 30, carried_over: 0 })
  expect(allowanceFor(anna, 2026)).toBeUndefined()
})

it('finds who is off, with the first and last day', () => {
  const names = (date: string) => vacationsOn(people, date).map(({ person }) => person.name)
  expect(['2027-05-02', '2027-05-03', '2027-05-07', '2027-05-08'].map(names)).toEqual([
    [], ['Anna'], ['Anna'], [],
  ])
})

it('finds overlaps, but not with itself', () => {
  const period = vacation('2027-05-07', '2027-05-10')
  expect(findOverlap(anna, 'new', period)?.id).toBe('2027-05-03')
  expect(findOverlap(anna, '2027-05-03', period)).toBeUndefined()
  expect(findOverlap(anna, 'new', vacation('2027-05-08', '2027-05-10'))).toBeUndefined()
})

it('refuses periods that cannot be meant', () => {
  expect(isValidPeriod('2027-05-03', '2027-05-03')).toBe(true)
  expect(isValidPeriod('2027-05-03', '2027-05-02')).toBe(false)
  expect(isValidPeriod('0002-05-03', '2027-05-03')).toBe(false)
  expect(isValidPeriod('2027-05-03', '2029-05-03')).toBe(false)
  expect(isValidPeriod('', '')).toBe(false)
})

it('reads whole and half days', () => {
  expect(['30', '27,5', '2.5', '0', '27,3', '-1', '', '400'].map(parseDays)).toEqual([
    30, 27.5, 2.5, 0, undefined, undefined, undefined, undefined,
  ])
})

it('starts months on the right weekday', () => {
  const february = monthDays(2027, 2)
  expect(february).toHaveLength(28)
  expect(february[0]).toBe('2027-02-01')
  const august = monthDays(2027, 8)
  expect(august.slice(5, 8)).toEqual([null, '2027-08-01', '2027-08-02'])
  expect(monthDays(2028, 2).at(-1)).toBe('2028-02-29')
})
