// Dates and times typed as digits. The separators are put in while typing, and
// a typed one counts too: a phone's number pad only has a comma or a dot.
import { isDateString } from './dates'

/** Splits after two digits, up to the given number of parts. A typed separator splits earlier. */
function split(text: string, count: number, lastLength: number, isFull: (part: string) => boolean) {
  const parts = ['']
  for (const char of text) {
    const part = parts[parts.length - 1]
    const isLast = parts.length === count
    if (/\d/.test(char)) {
      if (!isLast && isFull(part)) parts.push(char)
      else if (!isLast || part.length < lastLength) parts[parts.length - 1] += char
    } else if (!isLast && part) {
      parts.push('')
    }
  }
  return parts
}

/** "02012027" becomes "02.01.2027". */
export function maskDate(text: string): string {
  if (isDateString(text)) return formatDateInput(text)
  return split(text, 3, 4, (part) => part.length === 2).join('.')
}

/** "1830" becomes "18:30" and "830" becomes "8:30", as no hour starts with 3 to 9 and a digit. */
export function maskTime(text: string): string {
  return split(text, 2, 2, (part) => part.length === 2 || /^[3-9]$/.test(part)).join(':')
}

export const formatDateInput = (date: string) => date.split('-').reverse().join('.')

/**
 * The typed date as "YYYY-MM-DD", or null while it is not a complete, existing day.
 * A year of two digits is in this century up to lastShortYear, else in the last one.
 */
export function parseDateInput(text: string, lastShortYear: number): string | null {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/.exec(text)
  if (!match) return null
  const [, day, month, typed] = match
  let year = Number(typed)
  if (typed.length === 2) year += 2000 + year > lastShortYear ? 1900 : 2000
  if (year < 1900) return null
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  return isDateString(date) ? date : null
}

/** The typed time as "HH:MM", or null while it is not a complete time of day. */
export function parseTimeInput(text: string): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text)
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null
  return `${match[1].padStart(2, '0')}:${match[2]}`
}
