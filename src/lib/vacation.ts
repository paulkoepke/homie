import { Constants } from '@/lib/database.types'
import { addDays, formatDate, isWeekend } from '@/lib/dates'
import { type GermanState, holidays } from '@/lib/holidays'
import type { Row } from '@/lib/row'

export type Vacation = Row<'vacations'>
export type VacationAllowance = Row<'vacation_allowances'>
type PersonRow = Row<'people'>
/** Someone who takes vacations, with all of them and the days they have per year. */
export type VacationPerson = PersonRow & {
  vacation_allowances: VacationAllowance[]
  vacations: Vacation[]
}

export type PersonColor = VacationPerson['color']

export const personColors = Constants.public.Enums.person_color

/** A change to the vacations that can be stored and sent later. */
export type VacationChange =
  | { type: 'save-person'; person: PersonRow }
  | { type: 'delete-person'; id: string }
  | { type: 'save-allowance'; allowance: VacationAllowance }
  | { type: 'save'; vacation: Vacation }
  | { type: 'delete'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applyVacationChange(
  people: VacationPerson[],
  change: VacationChange,
): VacationPerson[] {
  switch (change.type) {
    case 'save-person': {
      const { person } = change
      if (people.some(({ id }) => id === person.id)) {
        return people.map((known) => (known.id === person.id ? { ...known, ...person } : known))
      }
      return [...people, { ...person, vacation_allowances: [], vacations: [] }]
    }
    case 'delete-person':
      return people.filter(({ id }) => id !== change.id)
    case 'save-allowance': {
      const { allowance } = change
      return people.map((person) => {
        if (person.id !== allowance.person_id) return person
        const others = person.vacation_allowances.filter(({ year }) => year !== allowance.year)
        return { ...person, vacation_allowances: [...others, allowance] }
      })
    }
    case 'save': {
      const { vacation } = change
      // Also takes it away from the person who had it before.
      return people.map((person) => {
        const others = person.vacations.filter(({ id }) => id !== vacation.id)
        return {
          ...person,
          vacations: person.id === vacation.person_id ? [...others, vacation] : others,
        }
      })
    }
    case 'delete':
      return people.map((person) => ({
        ...person,
        vacations: person.vacations.filter(({ id }) => id !== change.id),
      }))
  }
}

export type VacationPeriod = Pick<Vacation, 'start_date' | 'end_date' | 'half_start' | 'half_end'>

export const isHalfDay = (vacation: VacationPeriod, date: string) =>
  (date === vacation.start_date && vacation.half_start) ||
  (date === vacation.end_date && vacation.half_end)

const yearOf = (date: string) => Number(date.slice(0, 4))

/** The years a vacation touches, with how many days of each year it takes. */
export function daysPerYear(
  vacation: VacationPeriod,
  state?: GermanState | null,
): { year: number; days: number }[] {
  const result: { year: number; days: number }[] = []
  for (let year = yearOf(vacation.start_date); year <= yearOf(vacation.end_date); year++) {
    const free = new Set(holidays(year, state).map(({ date }) => date))
    const first = vacation.start_date > `${year}-01-01` ? vacation.start_date : `${year}-01-01`
    const last = vacation.end_date < `${year}-12-31` ? vacation.end_date : `${year}-12-31`
    let days = 0
    for (let date = first; date <= last; date = addDays(date, 1)) {
      if (!isWeekend(date) && !free.has(date)) days += isHalfDay(vacation, date) ? 0.5 : 1
    }
    result.push({ year, days })
  }
  return result
}

/** The days someone has in a year. Until they are entered, as many as in the last known year. */
export function allowanceFor(
  { vacation_allowances }: VacationPerson,
  year: number,
): Pick<VacationAllowance, 'days' | 'carried_over'> | undefined {
  const known = vacation_allowances
    .filter((allowance) => allowance.year <= year)
    .toSorted((a, b) => b.year - a.year)
    .at(0)
  if (!known || known.year === year) return known
  return { days: known.days, carried_over: 0 }
}

/** How many days of a year are planned and left. Without an allowance, nothing is known to be left. */
export function vacationBalance(person: VacationPerson, year: number, state?: GermanState | null) {
  const planned = person.vacations
    .flatMap((vacation) => daysPerYear(vacation, state))
    .reduce((sum, part) => (part.year === year ? sum + part.days : sum), 0)
  const allowance = allowanceFor(person, year)
  if (!allowance) return { planned }
  const total = allowance.days + allowance.carried_over
  return { planned, total, left: total - planned }
}

/** Everyone who is off on a day, in the order of the people. */
export const vacationsOn = (people: VacationPerson[], date: string) =>
  people.flatMap((person) =>
    person.vacations
      .filter(({ start_date, end_date }) => start_date <= date && date <= end_date)
      .map((vacation) => ({ person, vacation })),
  )

/** Another vacation of the same person at the same time, which would count days twice. */
export const findOverlap = (person: VacationPerson, id: string, period: VacationPeriod) =>
  person.vacations.find(
    (other) =>
      other.id !== id &&
      other.start_date <= period.end_date &&
      period.start_date <= other.end_date,
  )

const LONGEST_VACATION = 366

/** Also false while a date is still being typed. */
export const isValidPeriod = (start: string, end: string) =>
  start >= '2000-01-01' &&
  end <= '2100-12-31' &&
  start <= end &&
  end <= addDays(start, LONGEST_VACATION)

/** "3. Mai" or "3. Mai – 7. Mai" */
export function formatPeriod({ start_date, end_date }: Pick<Vacation, 'start_date' | 'end_date'>) {
  const format = (date: string) => formatDate(date, { day: 'numeric', month: 'short' })
  return start_date === end_date
    ? format(start_date)
    : `${format(start_date)} – ${format(end_date)}`
}

/** "4,5" */
export const formatNumber = (value: number) => value.toLocaleString('de-DE')

/** "1 Tag" or "4,5 Tage" */
export const formatDays = (days: number) => `${formatNumber(days)} ${days === 1 ? 'Tag' : 'Tage'}`

/** Whole or half days, undefined for anything else. */
export function parseDays(text: string): number | undefined {
  if (!/^\d{1,3}([.,][05])?$/.test(text.trim())) return undefined
  const days = Number(text.trim().replace(',', '.'))
  return days <= 366 ? days : undefined
}

/** The seven columns of the weeks of a month, Monday first. Null before the first day. */
export function monthDays(year: number, month: number): (string | null)[] {
  const first = new Date(year, month - 1, 1)
  const count = new Date(year, month, 0).getDate()
  const prefix = `${year}-${String(month).padStart(2, '0')}`
  return [
    ...Array<null>((first.getDay() + 6) % 7).fill(null),
    ...Array.from({ length: count }, (_, day) => `${prefix}-${String(day + 1).padStart(2, '0')}`),
  ]
}
