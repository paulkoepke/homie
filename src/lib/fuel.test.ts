import { expect, it } from 'vitest'
import {
  cheapest,
  formatFuelPrice,
  fuelGrade,
  fuelOptions,
  type FuelStation,
  nearestStations,
  pricesByDay,
  pricesByHour,
  shownGrades,
  stationAddress,
  stationPrice,
} from './fuel'

it.each([
  ['Super E10', 'e10'],
  ['e 10', 'e10'],
  ['Super E5', 'super'],
  ['Super', 'super'],
  ['Benzin', 'super'],
  ['Diesel', 'diesel'],
  ['Super Plus', undefined],
  ['Autogas', undefined],
  ['Strom', undefined],
  ['Elektro', undefined],
])('reads %s as %s', (fuel, grade) => {
  expect(fuelGrade(fuel)).toBe(grade)
})

it('shows the price of the car, all of them without a fuel and none for others', () => {
  expect(shownGrades('Diesel')).toEqual(['diesel'])
  expect(shownGrades('')).toEqual(['super', 'e10', 'diesel'])
  expect(shownGrades('Elektro')).toEqual([])
  expect(fuelOptions.slice(0, 3).map(fuelGrade)).toEqual(['super', 'e10', 'diesel'])
})

it('shows the tenth of a cent', () => {
  expect(formatFuelPrice(1.85)).toBe('1,850\u00a0€')
})

it('finds the three nearest stations that sell the fuel', () => {
  const station = (id: string, dist: number, prices: Partial<FuelStation>): FuelStation => ({
    id,
    name: id,
    brand: '',
    street: 'HAUPTSTR. 7',
    houseNumber: ' ',
    place: 'MUSTERSTADT',
    dist,
    isOpen: true,
    ...prices,
  })
  const stations = [
    station('far', 9, { e5: 1.8, diesel: 1.7 }),
    station('no-super', 1, { e5: false, e10: null, diesel: 1.7 }),
    station('a', 2, { e5: 1.9 }),
    station('b', 3, { e5: 1.9 }),
    station('c', 4, { e5: 1.9 }),
  ]
  const ids = (grade: 'super' | 'diesel') => nearestStations(stations, [grade]).map(({ id }) => id)
  expect(ids('super')).toEqual(['a', 'b', 'c'])
  expect(ids('diesel')).toEqual(['no-super', 'far'])
  expect(stationPrice(stations[1], 'super')).toBeUndefined()
  expect(stationAddress(stations[0])).toBe('HAUPTSTR. 7, MUSTERSTADT')
})

const history = [
  { date: '2026-12-25', hour: 12, e5: 1.7, e10: null, diesel: null },
  { date: '2026-12-30', hour: 7, e5: 1.85, e10: null, diesel: 1.6 },
  { date: '2026-12-30', hour: 18, e5: 1.8, e10: null, diesel: 1.6 },
  { date: '2026-12-30', hour: 23, e5: 1.8, e10: null, diesel: 1.6 },
  { date: '2027-01-01', hour: 12, e5: 1.9, e10: null, diesel: null },
]

it('finds the lowest price of each day', () => {
  const days = pricesByDay(history, 'super', '2027-01-01')
  expect(days.map(({ price }) => price)).toEqual([
    undefined, undefined, undefined, undefined, 1.8, undefined, 1.9,
  ])
  expect(days[0].date).toBe('2026-12-26')
  expect(pricesByDay(history, 'e10', '2027-01-01').every(({ price }) => !price)).toBe(true)
})

it('finds the price of each hour and the first cheapest one', () => {
  const hours = pricesByHour(history, 'super', '2026-12-30')
  expect([hours[0].hour, hours[hours.length - 1].hour]).toEqual([6, 23])
  expect(hours[1]).toEqual({ hour: 7, price: 1.85 })
  expect(hours[0].price).toBeUndefined()
  expect(cheapest(hours).hour).toBe(18)
  expect(pricesByHour(history, 'super', '2027-01-01')).toHaveLength(17)
})
