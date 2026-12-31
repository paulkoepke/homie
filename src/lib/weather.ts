import { queryOptions } from '@tanstack/react-query'
import type { Address } from '@/lib/address'

/** Queries under this key are left alone by refreshData(). */
export const WEATHER_KEY = 'weather'
const MAX_AGE_MS = 30 * 60 * 1000

export interface Place {
  name: string
  latitude: number
  longitude: number
}

interface FoundPlace extends Place {
  /** Only some of them, and often none. */
  postcodes?: string[]
}

export interface WeatherHour {
  /** Local time as "2027-01-04T15:00". */
  time: string
  temperature: number
  code: number
  isDay: boolean
  /** Probability of rain or snow in percent. */
  rain: number
}

export interface WeatherDay {
  date: string
  code: number
  min: number
  max: number
  rain: number
}

export interface Weather {
  hours: WeatherHour[]
  days: WeatherDay[]
}

type Columns<Key extends string> = { time: string[] } & Record<Key, (number | null)[]>

export interface ForecastResponse {
  hourly: Columns<'temperature_2m' | 'weather_code' | 'is_day' | 'precipitation_probability'>
  daily: Columns<
    'weather_code' | 'temperature_2m_min' | 'temperature_2m_max' | 'precipitation_probability_max'
  >
}

async function fetchJson<T>(url: string, params: Record<string, string>): Promise<T> {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`)
  if (!response.ok) throw new Error(`Open-Meteo answered with ${response.status}`)
  return (await response.json()) as T
}

function sharedStart(a: string, b: string): number {
  let length = 0
  while (length < a.length && a[length] === b[length]) length++
  return length
}

/** Of places with the same name, the one with the most similar postal code. The first one wins a tie. */
export function pickPlace(places: FoundPlace[], postalCode: string): Place | null {
  const score = ({ postcodes = [] }: FoundPlace) =>
    Math.max(0, ...postcodes.map((code) => sharedStart(code, postalCode)))
  const [best] = places.toSorted((a, b) => score(b) - score(a))
  return best ? { name: best.name, latitude: best.latitude, longitude: best.longitude } : null
}

/** Where the home is, null if Open-Meteo does not know it. Only gets the postal code or city. */
export const placeQuery = ({ postal_code, city }: Pick<Address, 'postal_code' | 'city'>) =>
  queryOptions({
    queryKey: [WEATHER_KEY, 'place', postal_code, city],
    staleTime: Infinity,
    enabled: Boolean(city || postal_code),
    queryFn: async () => {
      const { results = [] } = await fetchJson<{ results?: FoundPlace[] }>(
        'https://geocoding-api.open-meteo.com/v1/search',
        { name: city || postal_code, count: '100', language: 'de', countryCode: 'DE' },
      )
      return pickPlace(results, postal_code)
    },
  })

export function parseForecast({ hourly, daily }: ForecastResponse): Weather {
  return {
    hours: hourly.time.map((time, i) => ({
      time,
      temperature: hourly.temperature_2m[i] ?? 0,
      code: hourly.weather_code[i] ?? 0,
      isDay: hourly.is_day[i] === 1,
      rain: hourly.precipitation_probability[i] ?? 0,
    })),
    days: daily.time.map((date, i) => ({
      date,
      code: daily.weather_code[i] ?? 0,
      min: daily.temperature_2m_min[i] ?? 0,
      max: daily.temperature_2m_max[i] ?? 0,
      rain: daily.precipitation_probability_max[i] ?? 0,
    })),
  }
}

/** The next 48 hours and 7 days. Kept on the device and loaded again after half an hour. */
export const weatherQuery = (place: Place | null | undefined) =>
  queryOptions({
    queryKey: [WEATHER_KEY, 'forecast', place?.latitude, place?.longitude],
    staleTime: MAX_AGE_MS,
    enabled: Boolean(place),
    queryFn: async () =>
      parseForecast(
        await fetchJson<ForecastResponse>('https://api.open-meteo.com/v1/forecast', {
          latitude: String(place?.latitude),
          longitude: String(place?.longitude),
          timezone: 'Europe/Berlin',
          hourly: 'temperature_2m,weather_code,is_day,precipitation_probability',
          daily: 'weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max',
          forecast_hours: '48',
          forecast_days: '7',
        }),
      ),
  })

export type WeatherKind =
  | 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'ice' | 'snow' | 'thunder'

export const weatherLabels: Record<WeatherKind, string> = {
  clear: 'Klar',
  partly: 'Teils bewölkt',
  cloudy: 'Bewölkt',
  fog: 'Nebel',
  drizzle: 'Nieselregen',
  rain: 'Regen',
  ice: 'Eisregen',
  snow: 'Schnee',
  thunder: 'Gewitter',
}

/** Groups the WMO codes, see the table on https://open-meteo.com/en/docs. */
export function weatherKind(code: number): WeatherKind {
  if (code >= 95) return 'thunder'
  if ([56, 57, 66, 67].includes(code)) return 'ice'
  if (code === 85 || code === 86 || (code >= 71 && code <= 77)) return 'snow'
  if (code >= 61) return 'rain'
  if (code >= 51) return 'drizzle'
  if (code >= 45) return 'fog'
  if (code === 3) return 'cloudy'
  return code === 2 ? 'partly' : 'clear'
}

const RAIN_WORTH_NAMING = 30
const RAIN_LIKELY = 50

/** "Regen 60 %, ab etwa 15 Uhr" for the rest of the day. Empty if it probably stays dry. */
export function formatRain(hours: WeatherHour[], hour: string): string {
  const rest = hours.filter(({ time }) => time >= hour && time.slice(0, 10) === hour.slice(0, 10))
  const highest = Math.max(0, ...rest.map(({ rain }) => rain))
  if (highest < RAIN_WORTH_NAMING) return ''
  const wettest = rest.find(({ rain }) => rain === highest)
  const label = wettest && weatherKind(wettest.code) === 'snow' ? 'Schnee' : 'Regen'
  const start = rest.find(({ rain }) => rain >= RAIN_LIKELY)
  const from =
    start && start.time.slice(0, 13) > hour ? `ab etwa ${Number(start.time.slice(11, 13))} Uhr` : ''
  return [`${label} ${highest} %`, from].filter(Boolean).join(', ')
}

/** "7°", never "-0°". */
export const formatTemperature = (degrees: number) => `${Math.round(degrees) || 0}°`
