// Plain local dates as "YYYY-MM-DD", the format of the database. Going through
// the local calendar instead of milliseconds keeps them right across DST.

export function toDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function parseDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function addDays(date: string, days: number): string {
  const result = parseDate(date)
  result.setDate(result.getDate() + days)
  return toDateString(result)
}

export type RepeatUnit = 'day' | 'week' | 'month' | 'year'

/** Months without the day end earlier: a month after January 31 is February 28. */
export function addInterval(date: string, count: number, unit: RepeatUnit): string {
  if (unit === 'day' || unit === 'week') return addDays(date, unit === 'week' ? count * 7 : count)
  const start = parseDate(date)
  const month = start.getMonth() + (unit === 'year' ? count * 12 : count)
  const lastDay = new Date(start.getFullYear(), month + 1, 0).getDate()
  return toDateString(new Date(start.getFullYear(), month, Math.min(start.getDate(), lastDay)))
}

/** The first day of the rhythm that is not before the given one. */
export function nextInRhythm(start: string, every: number, unit: RepeatUnit, from: string): string {
  let next = start
  // Counted from the start, so that the 31st comes back after a shorter month.
  for (let count = 1; next < from; count++) next = addInterval(start, count * every, unit)
  return next
}

export const repeatLabels: Record<RepeatUnit, [one: string, many: string]> = {
  day: ['Täglich', 'Tage'],
  week: ['Wöchentlich', 'Wochen'],
  month: ['Monatlich', 'Monate'],
  year: ['Jährlich', 'Jahre'],
}

/** The Monday of the week that contains the date. */
export function startOfWeek(date: string): string {
  return addDays(date, -((parseDate(date).getDay() + 6) % 7))
}

export const isWeekend = (date: string) => [0, 6].includes(parseDate(date).getDay())

export function isDateString(text: string | null): text is string {
  return text !== null && /^\d{4}-\d{2}-\d{2}$/.test(text) && toDateString(parseDate(text)) === text
}

/** "Heute", "Morgen" or the date in the given format. */
export function formatDay(
  date: string,
  today: string,
  options: Intl.DateTimeFormatOptions,
): string {
  if (date === today) return 'Heute'
  if (date === addDays(today, 1)) return 'Morgen'
  return formatDate(date, options)
}

export function formatDate(date: string, options: Intl.DateTimeFormatOptions): string {
  return parseDate(date).toLocaleDateString('de-DE', options)
}

/** "in 9 Jahren", "in 5 Monaten" or "in 12 Tagen", rounded down. For a later day than today. */
export function formatUntil(date: string, today: string): string {
  const fits = (count: number, unit: RepeatUnit) => addInterval(today, count, unit) <= date
  let months = 0
  while (fits(months + 1, 'month')) months++
  if (months >= 12) return `in ${Math.floor(months / 12)} ${months < 24 ? 'Jahr' : 'Jahren'}`
  if (months > 0) return `in ${months} ${months === 1 ? 'Monat' : 'Monaten'}`
  let days = 0
  while (fits(days + 1, 'day')) days++
  return `in ${days} ${days === 1 ? 'Tag' : 'Tagen'}`
}

/** Sorts dated entries. On the same day, the one entered last comes first. */
export function latestFirst<T extends { date: string; created_at: string }>(entries: T[]): T[] {
  return entries.toSorted(
    (a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at),
  )
}

/** "4. Januar 2027" */
export const formatLongDate = (date: string) =>
  formatDate(date, { day: 'numeric', month: 'long', year: 'numeric' })
