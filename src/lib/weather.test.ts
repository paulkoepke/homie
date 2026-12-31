import { expect, it } from 'vitest'
import { FUEL_KEY } from './fuel'
import { queryClient, refreshData } from './query-client'
import {
  formatRain,
  formatTemperature,
  parseForecast,
  pickPlace,
  WEATHER_KEY,
  type WeatherHour,
  weatherKind,
} from './weather'

const hour = (time: string, rain: number, code = 61): WeatherHour => ({
  time,
  rain,
  code,
  temperature: 5,
  isDay: true,
})

it('tells places with the same name apart by the postal code', () => {
  const place = (name: string, postcodes?: string[]) => ({ name, latitude: 1, longitude: 2, postcodes })
  const places = [place('first'), place('north', ['23730']), place('south', ['67433', '67435'])]
  expect(pickPlace(places, '67434')?.name).toBe('south')
  expect(pickPlace(places, '99999')?.name).toBe('first')
  expect(pickPlace(places, '')?.name).toBe('first')
  expect(pickPlace([], '67434')).toBeNull()
})

it.each([
  ['likely later', [hour('2027-01-04T14:00', 10), hour('2027-01-04T15:00', 60)], 'Regen 60 %, ab etwa 15 Uhr'],
  ['already likely', [hour('2027-01-04T14:00', 80)], 'Regen 80 %'],
  ['only possible', [hour('2027-01-04T18:00', 40)], 'Regen 40 %'],
  ['snow', [hour('2027-01-04T14:00', 70, 73)], 'Schnee 70 %'],
  ['dry', [hour('2027-01-04T14:00', 20)], ''],
  ['over, or tomorrow', [hour('2027-01-04T13:00', 90), hour('2027-01-05T00:00', 90)], ''],
])('names the rain of the rest of the day: %s', (_, hours, text) => {
  expect(formatRain(hours, '2027-01-04T14')).toBe(text)
})

it('groups the weather codes', () => {
  expect([0, 1, 2, 3, 45, 53, 57, 63, 67, 75, 81, 86, 95, 99].map(weatherKind)).toEqual([
    'clear', 'clear', 'partly', 'cloudy', 'fog', 'drizzle', 'ice', 'rain', 'ice', 'snow', 'rain',
    'snow', 'thunder', 'thunder',
  ])
})

it('reads the forecast and rounds without a negative zero', () => {
  const { hours, days } = parseForecast({
    hourly: {
      time: ['2027-01-04T14:00'], temperature_2m: [-0.4], weather_code: [3], is_day: [0],
      precipitation_probability: [null],
    },
    daily: {
      time: ['2027-01-04'], weather_code: [61], temperature_2m_min: [-2.6],
      temperature_2m_max: [3.5], precipitation_probability_max: [55],
    },
  })
  expect(hours).toEqual([{ time: '2027-01-04T14:00', temperature: -0.4, code: 3, isDay: false, rain: 0 }])
  expect(days).toEqual([{ date: '2027-01-04', code: 61, min: -2.6, max: 3.5, rain: 55 }])
  expect([-0.4, -2.6, 3.5].map(formatTemperature)).toEqual(['0°', '-3°', '4°'])
})

it('keeps the weather and fuel prices when everything else is refreshed', async () => {
  queryClient.setQueryData([WEATHER_KEY, 'forecast'], 'cached')
  queryClient.setQueryData([FUEL_KEY], 'cached')
  queryClient.setQueryData(['appointments'], [])
  await refreshData()
  expect(queryClient.getQueryState([WEATHER_KEY, 'forecast'])?.isInvalidated).toBe(false)
  expect(queryClient.getQueryState([FUEL_KEY])?.isInvalidated).toBe(false)
  expect(queryClient.getQueryState(['appointments'])?.isInvalidated).toBe(true)
  queryClient.clear()
})
