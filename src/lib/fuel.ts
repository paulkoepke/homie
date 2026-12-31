import { addDays } from './dates.js'

/** Queries under this key are left alone by refreshData(). */
export const FUEL_KEY = 'fuel'
export const FUEL_MAX_AGE_MS = 30 * 60 * 1000

/** Kinds of fuel with a known price. */
export type FuelGrade = 'super' | 'e10' | 'diesel'

export const fuelLabels: Record<FuelGrade, string> = {
  super: 'Super E5',
  e10: 'Super E10',
  diesel: 'Diesel',
}
export const fuelGrades = Object.keys(fuelLabels) as FuelGrade[]

/** What can be chosen for a car. There is no price for the last ones. */
export const fuelOptions = [...Object.values(fuelLabels), 'Super Plus', 'Autogas', 'Elektro']

/** Also understands what was typed in when the fuel was still free text. */
export function fuelGrade(fuel: string): FuelGrade | undefined {
  if (/diesel/i.test(fuel)) return 'diesel'
  if (/plus|98|102/i.test(fuel)) return undefined
  if (/e\s?10/i.test(fuel)) return 'e10'
  return /super|benzin|e\s?5/i.test(fuel) ? 'super' : undefined
}

/** The grades to show for a car: its own one, all while the fuel is not entered, none for others. */
export function shownGrades(fuel: string): FuelGrade[] {
  if (!fuel) return fuelGrades
  const grade = fuelGrade(fuel)
  return grade ? [grade] : []
}

/** A station as in the answer of Tankerkönig. */
export interface FuelStation {
  id: string
  name: string
  brand: string
  street: string
  houseNumber: string
  place: string
  /** Kilometers in a straight line. */
  dist: number
  isOpen: boolean
  /** Euros per liter, without a usable number for fuels that are not sold there. */
  e5?: number | false | null
  e10?: number | false | null
  diesel?: number | false | null
}

const SHOWN_STATIONS = 3
/** As long as the database keeps the prices. */
const HISTORY_DAYS = 7

type FuelPrices = Pick<FuelStation, 'e5' | 'e10' | 'diesel'>

export const stationPrice = (prices: FuelPrices, grade: FuelGrade): number | undefined =>
  prices[grade === 'super' ? 'e5' : grade] || undefined

/** The lowest prices within an hour, from the database. */
export interface HourPrices extends FuelPrices {
  date: string
  hour: number
}

const lowestPrice = (history: HourPrices[], grade: FuelGrade): number | undefined => {
  const prices = history.flatMap((entry) => stationPrice(entry, grade) ?? [])
  return prices.length > 0 ? Math.min(...prices) : undefined
}

/** The lowest price of the last days from old to new, without one where none was stored. */
export const pricesByDay = (history: HourPrices[], grade: FuelGrade, today: string) =>
  Array.from({ length: HISTORY_DAYS }, (_, index) => {
    const date = addDays(today, index - HISTORY_DAYS + 1)
    return { date, price: lowestPrice(history.filter((entry) => entry.date === date), grade) }
  })

/** From 6 to 22, when the job checks, and further if someone opened the page earlier or later. */
export function pricesByHour(history: HourPrices[], grade: FuelGrade, date: string) {
  const day = history.filter((entry) => entry.date === date)
  const first = Math.min(6, ...day.map(({ hour }) => hour))
  const last = Math.max(22, ...day.map(({ hour }) => hour))
  return Array.from({ length: last - first + 1 }, (_, index) => {
    const hour = first + index
    return { hour, price: lowestPrice(day.filter((entry) => entry.hour === hour), grade) }
  })
}

/** The first of the entries with the lowest price. */
export const cheapest = <T extends { price?: number }>(entries: T[]): T =>
  entries.reduce((a, b) => ((b.price ?? Infinity) < (a.price ?? Infinity) ? b : a))

/** The nearest stations with a price for one of the grades. */
export const nearestStations = (stations: FuelStation[], grades: FuelGrade[]): FuelStation[] =>
  stations
    .filter((station) => grades.some((grade) => stationPrice(station, grade)))
    .toSorted((a, b) => a.dist - b.dist)
    .slice(0, SHOWN_STATIONS)

/** "Hauptstr. 7, Musterstadt". The parts are often padded with spaces or empty. */
export const stationAddress = ({ street, houseNumber, place }: FuelStation) =>
  [`${street.trim()} ${(houseNumber ?? '').trim()}`.trim(), place.trim()].filter(Boolean).join(', ')

/** "1,849 €", with the tenth of a cent that fuel is sold by. */
export const formatFuelPrice = (euros: number) =>
  euros.toLocaleString('de-DE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 3,
  })
