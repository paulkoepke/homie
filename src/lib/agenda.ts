import { Constants } from '@/lib/database.types'
import { addDays, nextInRhythm, type RepeatUnit, toDateString } from '@/lib/dates'
import type { Row } from '@/lib/row'

export type Appointment = Row<'appointments'>

export type AppointmentCategory = Appointment['category']

export const appointmentCategories = Constants.public.Enums.appointment_category

export const categoryLabels: Record<AppointmentCategory, string> = {
  general: 'Allgemein',
  doctor: 'Arzt',
  vet: 'Tierarzt',
  home: 'Haushalt',
  leisure: 'Freizeit',
  travel: 'Reise',
  inspection: 'TÜV',
  waste: 'Abfall',
}

/** How an appointment can come back. */
export const appointmentRepeats = ['week', 'month', 'year'] as const satisfies RepeatUnit[]

/** What the lists of appointments show: appointments and birthdays. */
export interface AgendaEntry
  extends Pick<Appointment, 'id' | 'title' | 'date' | 'time' | 'note'> {
  category: AppointmentCategory | 'birthday'
  repeat_unit?: RepeatUnit | null
  person_id?: string | null
  /** The page of whoever has birthday. Everything else opens as an appointment. */
  url?: string
}

/** A change to the appointments that can be stored and sent later. */
export type AppointmentChange =
  | { type: 'save'; appointment: Appointment }
  | { type: 'delete'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applyAppointmentChange(
  appointments: Appointment[],
  change: AppointmentChange,
): Appointment[] {
  switch (change.type) {
    case 'save': {
      const others = appointments.filter(({ id }) => id !== change.appointment.id)
      return [...others, change.appointment]
    }
    case 'delete':
      return appointments.filter(({ id }) => id !== change.id)
  }
}

/** Over as soon as the time is reached. Without a time, a day is only over when it ends. */
export const isOver = ({ date, time }: Pick<AgendaEntry, 'date' | 'time'>, now: Date) =>
  time ? new Date(`${date}T${time}`) <= now : date < toDateString(now)

/**
 * Repeating appointments with the date they have next, as seen from the given day.
 * With the current time, those that are already over today move on to their next day.
 */
export function nextOccurrences(
  appointments: Appointment[],
  from: string,
  now?: Date,
): Appointment[] {
  return appointments.map((appointment) => {
    const { date, repeat_unit } = appointment
    if (!repeat_unit) return appointment
    const next = { ...appointment, date: nextInRhythm(date, 1, repeat_unit, from) }
    return now && isOver(next, now)
      ? { ...next, date: nextInRhythm(date, 1, repeat_unit, addDays(from, 1)) }
      : next
  })
}

/**
 * From today on with the next first, and past ones with the latest first.
 * With the current time, those that are already over today count as past.
 */
export function splitAppointments<T extends AgendaEntry>(
  appointments: T[],
  today: string,
  now?: Date,
) {
  const isPast = (entry: T) => entry.date < today || (now !== undefined && isOver(entry, now))
  // Appointments without a time last all day and come first.
  const start = ({ date, time }: T) => `${date} ${time ?? ''}`
  const sorted = appointments.toSorted((a, b) => start(a).localeCompare(start(b)))
  return {
    upcoming: sorted.filter((entry) => !isPast(entry)),
    past: sorted.filter(isPast).reverse(),
  }
}

/** What the start page shows: the bins to put out for tomorrow, and everything that is next. */
export function homeAgenda<T extends AgendaEntry>(entries: T[], today: string, now: Date) {
  const { upcoming } = splitAppointments(entries, today, now)
  const tomorrow = addDays(today, 1)
  return {
    waste: upcoming.filter(({ category, date }) => category === 'waste' && date === tomorrow),
    next: upcoming,
  }
}

/**
 * The next appointment of a category, today included, on request only of one car.
 * A repeating one has its next date.
 */
export function findNext(
  appointments: Appointment[],
  category: AppointmentCategory,
  today: string,
  carId?: string,
): Appointment | undefined {
  const matches = appointments.filter(
    (appointment) =>
      appointment.category === category && (!carId || appointment.car_id === carId),
  )
  return splitAppointments(nextOccurrences(matches, today), today).upcoming.at(0)
}

/** The change after the day of an appointment was edited elsewhere, if there is any. */
export function rescheduleChange(
  current: Appointment | undefined,
  date: string,
  created: Omit<Appointment, 'date'>,
): AppointmentChange | undefined {
  if (date === (current?.date ?? '')) return undefined
  if (date) return { type: 'save', appointment: { ...(current ?? created), date } }
  return current && { type: 'delete', id: current.id }
}

/** Groups sorted appointments by month, as "YYYY-MM". */
export function groupByMonth<T extends AgendaEntry>(appointments: T[]): [string, T[]][] {
  const months = new Map<string, T[]>()
  for (const appointment of appointments) {
    const month = appointment.date.slice(0, 7)
    months.set(month, [...(months.get(month) ?? []), appointment])
  }
  return [...months]
}

/** "18:30 Uhr" from "18:30" or the "18:30:00" of the database. */
export const formatTime = (time: string) => `${time.slice(0, 5)} Uhr`
