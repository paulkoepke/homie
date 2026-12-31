import { categoryLabels } from '@/lib/agenda'
import type { Row } from '@/lib/row'

export type Car = Row<'cars'>

/** A change to the cars that can be stored and sent later. */
export type CarChange = { type: 'save'; car: Car } | { type: 'delete'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applyCarChange(cars: Car[], change: CarChange): Car[] {
  switch (change.type) {
    case 'save':
      // In its place, so that the order of the cars stays the same.
      return cars.some(({ id }) => id === change.car.id)
        ? cars.map((car) => (car.id === change.car.id ? change.car : car))
        : [...cars, change.car]
    case 'delete':
      return cars.filter(({ id }) => id !== change.id)
  }
}

/** The title of a new inspection, which also tells the cars apart in reminders. */
export const inspectionTitle = (carName: string) => `${categoryLabels.inspection} ${carName}`

/** Upper case without spaces, the way the number is written in the papers. */
export const normalizeVin = (vin: string) => vin.replace(/\s/g, '').toUpperCase()

/** "m-ab  123" becomes "M-AB 123". */
export const normalizePlate = (plate: string) => plate.trim().replace(/\s+/g, ' ').toUpperCase()

/** Reads "84.500 km". Returns null for empty input and undefined for anything invalid. */
export function parseMileage(input: string): number | null | undefined {
  const text = input.replace(/\s|\.|km$/g, '')
  if (text === '') return null
  return /^\d{1,7}$/.test(text) ? Number(text) : undefined
}

export const formatMileage = (mileage: number) => `${mileage.toLocaleString('de-DE')} km`
