import { ChevronDown, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { WeatherIcon } from '@/components/weather-icon'
import { useHour } from '@/hooks/use-hour'
import { useOnline } from '@/hooks/use-online'
import { useWeather } from '@/hooks/use-weather'
import { formatDate } from '@/lib/dates'
import {
  formatRain,
  formatTemperature,
  type WeatherDay,
  type WeatherHour,
  weatherKind,
  weatherLabels,
} from '@/lib/weather'

/** Offline, an older forecast is no longer worth showing. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000
const SHOWN_HOURS = 24

/** The weather at home now. Unfolds to the next hours and days. */
export function WeatherCard() {
  const { home, place, weather } = useWeather()
  const hour = useHour()
  const today = hour.slice(0, 10)
  const online = useOnline()

  if (!home.data) return null
  if (!home.data.city && !home.data.postal_code) {
    return <AddressLink>Adresse eintragen, um hier das Wetter zu sehen</AddressLink>
  }
  if (place.data === null) {
    return <AddressLink>Für eure Adresse gibt es kein Wetter. Stadt prüfen</AddressLink>
  }

  const isOld = new Date(`${hour}:00`).getTime() - weather.dataUpdatedAt > MAX_AGE_MS
  const hours = weather.data?.hours.filter(({ time }) => time >= hour) ?? []
  const days = weather.data?.days.filter(({ date }) => date >= today) ?? []
  const now = hours.at(0)
  const day = days.at(0)
  if (!place.data || !now || !day || isOld) {
    // Offline there is nothing to wait for.
    if (!online) return null
    const failed = place.isError || weather.isError
    return (
      <p className="flex min-h-16 items-center rounded-xl border bg-card px-4 text-sm text-muted-foreground">
        {failed ? 'Das Wetter ist gerade nicht verfügbar.' : 'Wetter lädt …'}
      </p>
    )
  }

  const updated = new Date(weather.dataUpdatedAt).toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  })
  return (
    // Without min-w-0, the hours would stretch the page instead of scrolling.
    <details className="group min-w-0 rounded-xl border bg-card">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
        <WeatherIcon code={now.code} isNight={!now.isDay} className="size-8 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block">
            <span className="font-heading text-xl font-medium">
              {formatTemperature(now.temperature)}
            </span>{' '}
            {weatherLabels[weatherKind(now.code)]}
          </span>
          <span className="block text-sm text-muted-foreground">
            {[
              `${formatTemperature(day.min)} bis ${formatTemperature(day.max)}`,
              formatRain(hours, hour),
              !online && `Stand ${updated} Uhr`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
        />
      </summary>
      <Hours hours={hours.slice(0, SHOWN_HOURS)} />
      <Days days={days} today={today} />
      <p className="border-t px-4 py-2 text-xs text-muted-foreground">
        {place.data.name}, Stand {updated} Uhr. Daten von{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">
          Open-Meteo.com
        </a>
      </p>
    </details>
  )
}

function Hours({ hours }: { hours: WeatherHour[] }) {
  return (
    <ul className="flex overflow-x-auto overscroll-x-contain border-t px-2 py-3">
      {hours.map(({ time, code, isDay, temperature, rain }) => (
        <li key={time} className="grid w-14 shrink-0 justify-items-center gap-1 text-sm">
          <span className="text-muted-foreground">{Number(time.slice(11, 13))} Uhr</span>
          <WeatherIcon code={code} isNight={!isDay} />
          <span className="font-bold">{formatTemperature(temperature)}</span>
          <span className="text-xs text-muted-foreground">{rain} %</span>
        </li>
      ))}
    </ul>
  )
}

function Days({ days, today }: { days: WeatherDay[]; today: string }) {
  return (
    <ul className="grid gap-2 border-t px-4 py-3 text-sm">
      {days.map(({ date, code, min, max, rain }) => (
        <li key={date} className="flex items-center gap-3">
          <span className="flex-1">
            {date === today ? 'Heute' : formatDate(date, { weekday: 'long' })}
          </span>
          <WeatherIcon code={code} />
          <span className="w-12 text-right text-muted-foreground">{rain} %</span>
          <span className="w-20 text-right">
            <span className="text-muted-foreground">{formatTemperature(min)}</span>{' '}
            <span className="font-bold">{formatTemperature(max)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function AddressLink({ children }: { children: string }) {
  return (
    <Link
      to="/housing"
      className="flex min-h-14 items-center gap-3 rounded-xl border border-dashed px-4 py-2 text-muted-foreground"
    >
      <span className="flex-1">{children}</span>
      <ChevronRight aria-hidden className="size-5" />
    </Link>
  )
}
