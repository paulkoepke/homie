import { Constants } from '@/lib/database.types'
import { addDays, toDateString } from '@/lib/dates'
import type { Row } from '@/lib/row'

export type GermanState = NonNullable<Row<'homes'>['state']>

export const germanStates = Constants.public.Enums.german_state

export const stateLabels: Record<GermanState, string> = {
  BW: 'Baden-Württemberg',
  BY: 'Bayern',
  BE: 'Berlin',
  BB: 'Brandenburg',
  HB: 'Bremen',
  HH: 'Hamburg',
  HE: 'Hessen',
  MV: 'Mecklenburg-Vorpommern',
  NI: 'Niedersachsen',
  NW: 'Nordrhein-Westfalen',
  RP: 'Rheinland-Pfalz',
  SL: 'Saarland',
  SN: 'Sachsen',
  ST: 'Sachsen-Anhalt',
  SH: 'Schleswig-Holstein',
  TH: 'Thüringen',
}

export interface Holiday {
  date: string
  name: string
}

type HolidayRule = [date: string, name: string, states?: GermanState[]]

/** Gauss's algorithm in the version for the Gregorian calendar. */
function easterSunday(year: number): string {
  const century = Math.floor(year / 100)
  const golden = year % 19
  const moon =
    (19 * golden + century - Math.floor(century / 4) -
      Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3) + 15) % 30
  const weekday = (32 + 2 * (century % 4) + 2 * Math.floor((year % 100) / 4) - moon - (year % 4)) % 7
  const correction = Math.floor((golden + 11 * moon + 22 * weekday) / 451)
  const days = moon + weekday - 7 * correction + 114
  return toDateString(new Date(year, Math.floor(days / 31) - 1, (days % 31) + 1))
}

/**
 * The public holidays of a year in order, without a state only those of the whole country.
 * Those that only some towns have are left out, except for Mariä Himmelfahrt, which most of
 * Bavaria has.
 */
export function holidays(year: number, state?: GermanState | null): Holiday[] {
  const easter = easterSunday(year)
  // The third Wednesday before the first Sunday of Advent, so the last one before November 23.
  const november22 = new Date(year, 10, 22)
  const repentance = addDays(toDateString(november22), -((november22.getDay() + 4) % 7))

  const all: HolidayRule[] = [
    [`${year}-01-01`, 'Neujahr'],
    [`${year}-01-06`, 'Heilige Drei Könige', ['BW', 'BY', 'ST']],
    [`${year}-03-08`, 'Frauentag', ['BE', 'MV']],
    [addDays(easter, -2), 'Karfreitag'],
    [easter, 'Ostersonntag', ['BB']],
    [addDays(easter, 1), 'Ostermontag'],
    [`${year}-05-01`, 'Tag der Arbeit'],
    [addDays(easter, 39), 'Christi Himmelfahrt'],
    [addDays(easter, 49), 'Pfingstsonntag', ['BB']],
    [addDays(easter, 50), 'Pfingstmontag'],
    [addDays(easter, 60), 'Fronleichnam', ['BW', 'BY', 'HE', 'NW', 'RP', 'SL']],
    [`${year}-08-15`, 'Mariä Himmelfahrt', ['BY', 'SL']],
    [`${year}-09-20`, 'Weltkindertag', ['TH']],
    [`${year}-10-03`, 'Tag der Deutschen Einheit'],
    [
      `${year}-10-31`,
      'Reformationstag',
      ['BB', 'HB', 'HH', 'MV', 'NI', 'SN', 'ST', 'SH', 'TH'],
    ],
    [`${year}-11-01`, 'Allerheiligen', ['BW', 'BY', 'NW', 'RP', 'SL']],
    [repentance, 'Buß- und Bettag', ['SN']],
    // Only once, 75 years after it.
    ...(year === 2028
      ? [['2028-06-17', 'Jahrestag des Volksaufstands', ['BE']] satisfies HolidayRule]
      : []),
    [`${year}-12-25`, '1. Weihnachtstag'],
    [`${year}-12-26`, '2. Weihnachtstag'],
  ]
  return all
    .filter(([, , states]) => !states || (state && states.includes(state)))
    .map(([date, name]) => ({ date, name }))
    .toSorted((a, b) => a.date.localeCompare(b.date))
}
