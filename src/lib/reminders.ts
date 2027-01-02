const MINUTES_PER_DAY = 24 * 60

/** Without a time, reminders count from 9:00, as in private.send_due_reminders(). */
const ALL_DAY_TIME = '09:00'

export const DEFAULT_REMINDER = MINUTES_PER_DAY
/** Leaves time to get an appointment at the vet. */
export const TREATMENT_REMINDER = 7 * MINUTES_PER_DAY
/** Vaccinations of pets must not run out, or rabies shots only count again after three weeks. */
export const VACCINATION_REMINDER = 28 * MINUTES_PER_DAY
/** Leaves time to get an appointment at the garage, the later ones are for a date that is closer. */
const INSPECTION_REMINDERS = [28 * MINUTES_PER_DAY, 7 * MINUTES_PER_DAY]

const dayOptions = [
  { minutes: MINUTES_PER_DAY, label: '1 Tag vorher' },
  { minutes: 2 * MINUTES_PER_DAY, label: '2 Tage vorher' },
  { minutes: 7 * MINUTES_PER_DAY, label: '1 Woche vorher' },
  { minutes: 28 * MINUTES_PER_DAY, label: '4 Wochen vorher' },
]
const timedOptions = [
  { minutes: 0, label: 'Zum Beginn' },
  { minutes: 5, label: '5 Minuten vorher' },
  { minutes: 15, label: '15 Minuten vorher' },
  { minutes: 30, label: '30 Minuten vorher' },
  { minutes: 60, label: '1 Stunde vorher' },
  { minutes: 120, label: '2 Stunden vorher' },
  ...dayOptions,
]
const allDayOptions = [
  { minutes: 0, label: 'Am selben Tag um 9 Uhr' },
  // For the bins, which have to be out early in the morning.
  { minutes: 15 * 60, label: 'Am Vorabend um 18 Uhr' },
  ...dayOptions.map(({ minutes, label }) => ({ minutes, label: `${label} um 9 Uhr` })),
]

export const reminderOptions = (time: string) => (time ? timedOptions : allDayOptions)

/** Without a time, "15 minutes before" turns into the same day. */
export const adjustReminder = (minutes: number | null, time: string) =>
  minutes === null || reminderOptions(time).some((option) => option.minutes === minutes)
    ? minutes
    : 0

export function isReminderOver(date: string, time: string, minutes: number, now: Date): boolean {
  const at = new Date(`${date}T${time || ALL_DAY_TIME}`)
  // In local time, so that a day before keeps the time across DST.
  at.setMinutes(at.getMinutes() - minutes)
  return at < now
}

/** The earliest reminder for the inspection of a car that is still to come. */
export const inspectionReminder = (date: string, now: Date): number =>
  INSPECTION_REMINDERS.find((minutes) => !isReminderOver(date, '', minutes, now)) ??
  DEFAULT_REMINDER
