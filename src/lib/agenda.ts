import { Constants } from '@/lib/database.types'
import { addDays, nextInRhythm, type RepeatUnit } from '@/lib/dates'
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

/** Repeating appointments with the date they have next, as seen from the given day. */
export function nextOccurrences(appointments: Appointment[], from: string): Appointment[] {
  return appointments.map((appointment) =>
    appointment.repeat_unit
      ? { ...appointment, date: nextInRhythm(appointment.date, 1, appointment.repeat_unit, from) }
      : appointment,
  )
}

/** From today on with the next first, and past ones with the latest first. */
export function splitAppointments<T extends AgendaEntry>(appointments: T[], today: string) {
  // Appointments without a time last all day and come first.
  const start = ({ date, time }: T) => `${date} ${time ?? ''}`
  const sorted = appointments.toSorted((a, b) => start(a).localeCompare(start(b)))
  return {
    upcoming: sorted.filter(({ date }) => date >= today),
    past: sorted.filter(({ date }) => date < today).reverse(),
  }
}

/** Earlier than this, birthdays would only take the place of appointments on the start page. */
const BIRTHDAY_NOTICE_DAYS = 14

/** What the start page shows: the bins for today and tomorrow, and everything else that is next. */
export function homeAgenda<T extends AgendaEntry>(entries: T[], today: string) {
  const { upcoming } = splitAppointments(entries, today)
  const tomorrow = addDays(today, 1)
  const lastBirthday = addDays(today, BIRTHDAY_NOTICE_DAYS)
  return {
    waste: upcoming.filter(({ category, date }) => category === 'waste' && date <= tomorrow),
    next: upcoming.filter(
      ({ category, date }) =>
        category !== 'waste' && (category !== 'birthday' || date <= lastBirthday),
    ),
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
