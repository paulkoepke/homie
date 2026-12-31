import { type AgendaEntry, type Appointment, formatTime, nextOccurrences } from '@/lib/agenda'
import { birthdayEntries } from '@/lib/birthdays'
import type { Contact } from '@/lib/contact'
import { addDays, formatLongDate, toDateString } from '@/lib/dates'
import type { Pet } from '@/lib/pet'
import type { Row } from '@/lib/row'
import { formatDays, type VacationPerson } from '@/lib/vacation'

export type Countdown = Row<'countdowns'>

/** A change to the countdowns that can be stored and sent later. */
export type CountdownChange =
  | { type: 'save'; countdown: Countdown }
  | { type: 'delete'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applyCountdownChange(countdowns: Countdown[], change: CountdownChange): Countdown[] {
  switch (change.type) {
    case 'save':
      return [...countdowns.filter(({ id }) => id !== change.countdown.id), change.countdown]
    case 'delete':
      return countdowns.filter(({ id }) => id !== change.id)
  }
}

/** Everything a countdown can be linked to. */
export interface LinkData {
  appointments: Appointment[]
  people: VacationPerson[]
  contacts: Contact[]
  pets: Pet[]
}

export const linkKeys = ['appointment_id', 'vacation_id', 'contact_id', 'pet_id'] as const
export type LinkKey = (typeof linkKeys)[number]

/** What is counted to or from. */
export interface Target {
  title: string
  date: string
  time: string | null
}

const moment = ({ date, time }: Pick<Target, 'date' | 'time'>) =>
  new Date(`${date}T${time ?? '00:00'}`)

/** Without a time, a day is only over when it ends. */
const isPast = (target: Pick<Target, 'date' | 'time'>, now: Date) =>
  target.time ? moment(target) <= now : target.date < toDateString(now)

/** Reached zero just now, not while the app was in the background. */
export const hasJustPassed = (target: Pick<Target, 'date' | 'time'>, now: Date) =>
  target.time !== null && isPast(target, now) && now.getTime() - moment(target).getTime() < 5000

/** A repeating appointment moves on to its next day as soon as it was reached. */
function nextAppointment(appointment: Appointment, now: Date): Target {
  const today = toDateString(now)
  const [next] = nextOccurrences([appointment], today)
  return isPast(next, now) ? nextOccurrences([appointment], addDays(today, 1))[0] : next
}

/** Every appointment, vacation or birthday with its next day. */
function linkTargets(key: LinkKey, data: LinkData, now: Date): (Target & { id: string })[] {
  const birthdays = (entries: AgendaEntry[]) =>
    entries.map(({ id, title, date }) => ({ id, title, date, time: null }))
  switch (key) {
    case 'appointment_id':
      return data.appointments.map((appointment) => {
        const { title, date, time } = nextAppointment(appointment, now)
        return { id: appointment.id, title, date, time }
      })
    case 'vacation_id':
      return data.people.flatMap(({ name, vacations }) =>
        vacations.map(({ id, title, start_date }) => ({
          id,
          title: title || `Urlaub von ${name}`,
          date: start_date,
          time: null,
        })),
      )
    case 'contact_id':
      return birthdays(birthdayEntries(data.contacts, [], toDateString(now)))
    case 'pet_id':
      return birthdays(birthdayEntries([], data.pets, toDateString(now)))
  }
}

export interface LinkOption extends Target {
  key: LinkKey
  id: string
}

/** What a countdown can be linked to, the next first. The one it already has always stays. */
export function linkOptions(data: LinkData, now: Date, current?: Countdown): LinkOption[] {
  // Bins are collected so often that they would bury everything else.
  const waste = new Set(
    data.appointments.filter(({ category }) => category === 'waste').map(({ id }) => id),
  )
  return linkKeys
    .flatMap((key) => linkTargets(key, data, now).map((target) => ({ ...target, key })))
    .filter(
      (option) =>
        current?.[option.key] === option.id || (!isPast(option, now) && !waste.has(option.id)),
    )
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'de'))
}

export interface CountdownEntry extends Target {
  countdown: Countdown
}

/** Undefined if what it is linked to is not there, like a birthday that was removed. */
function resolve(countdown: Countdown, data: LinkData, now: Date): CountdownEntry | undefined {
  const { title, date, time } = countdown
  if (date) return { countdown, title, date, time }
  const key = linkKeys.find((key) => countdown[key])
  const target = key && linkTargets(key, data, now).find(({ id }) => id === countdown[key])
  return target && { countdown, title: target.title, date: target.date, time: target.time }
}

/** The countdowns with the next first, the ones that count up, and the ones that reached zero. */
export function splitCountdowns(countdowns: Countdown[], data: LinkData, now: Date) {
  const entries = countdowns
    .flatMap((countdown) => resolve(countdown, data, now) ?? [])
    .toSorted((a, b) => moment(a).getTime() - moment(b).getTime())
  const down = entries.filter(({ countdown }) => !countdown.counts_up)
  return {
    down: down.filter((entry) => !isPast(entry, now)),
    up: entries.filter(({ countdown }) => countdown.counts_up),
    over: down.filter((entry) => isPast(entry, now)).reverse(),
  }
}

/** Counting up has to start in the past. */
export const isFuture = (target: Pick<Target, 'date' | 'time'>, now: Date) => moment(target) > now

/** "Heute" or "23 Tage", and with a time "23 Tage 04:12:09". */
export function formatCount(target: Pick<Target, 'date' | 'time'>, now: Date): string {
  const until = moment(target)
  const [from, to] = until < now ? [until, now] : [now, until]
  const midnight = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  let days = (midnight(to) - midnight(from)) / 86_400_000
  if (!target.time) return days === 0 ? 'Heute' : formatDays(days)

  // Days by the calendar, so that they keep their time across DST.
  const after = (count: number) => {
    const date = new Date(from)
    date.setDate(date.getDate() + count)
    return date
  }
  if (after(days) > to) days--
  const rest = to.getTime() - after(days).getTime()
  // Rounded up on the way down, so that zero is only shown when it is reached.
  const seconds = until < now ? Math.floor(rest / 1000) : Math.ceil(rest / 1000)
  // Rounding can fill the day.
  if (seconds === 86_400) return `${formatDays(days + 1)} 00:00:00`
  const clock = [seconds / 3600, (seconds / 60) % 60, seconds % 60]
    .map((part) => String(Math.floor(part)).padStart(2, '0'))
    .join(':')
  return days > 0 ? `${formatDays(days)} ${clock}` : clock
}

/** "4. Januar 2027, 18:30 Uhr" */
export const formatTarget = ({ date, time }: Pick<Target, 'date' | 'time'>) =>
  [formatLongDate(date), time && formatTime(time)].filter(Boolean).join(', ')
