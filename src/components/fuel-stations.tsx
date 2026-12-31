import { useQuery } from '@tanstack/react-query'
import { ChartLine } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { FactSection } from '@/components/fact-section'
import { FuelHistoryDialog } from '@/components/fuel-history-dialog'
import { Button } from '@/components/ui/button'
import { useHomePlace } from '@/hooks/use-home-place'
import {
  formatFuelPrice,
  fuelLabels,
  type FuelStation,
  nearestStations,
  shownGrades,
  stationAddress,
  stationPrice,
} from '@/lib/fuel'
import { fuelStationsQuery } from '@/lib/fuel-stations'

/** The nearest stations to the home that sell the fuel of the car. */
export function FuelStations({ fuel }: { fuel: string }) {
  const grades = shownGrades(fuel)
  const [opened, setOpened] = useState<FuelStation>()
  const { home, place, isExact } = useHomePlace(grades.length > 0)
  const stations = useQuery(fuelStationsQuery(grades.length > 0 ? place.data : null))

  if (grades.length === 0) return null

  // The city is needed even with a street.
  const noAddress = home.data && !home.data.city && !home.data.postal_code
  if (noAddress || place.data === null) {
    return (
      <FactSection title="Tankstellen in der Nähe">
        <p className="px-4 py-3 text-muted-foreground">
          <Link to="/housing" className="underline">
            {noAddress ? 'Adresse eintragen' : 'Stadt in der Adresse prüfen'}
          </Link>
          , um hier Tankstellen zu sehen.
        </p>
      </FactSection>
    )
  }
  // Also when something fails: prices are nice to have and not worth an error.
  if (!place.data || !stations.data) return null

  const nearest = nearestStations(stations.data, grades)
  const updated = new Date(stations.dataUpdatedAt).toLocaleString('de-DE', {
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  return (
    <FactSection title="Tankstellen in der Nähe">
      {nearest.length === 0 && (
        <p className="px-4 pt-3 text-muted-foreground">Keine Tankstelle im Umkreis gefunden.</p>
      )}
      <ul className="divide-y">
        {nearest.map((station) => (
          <li key={station.id} className="flex items-start justify-between gap-3 py-3 pr-1 pl-4">
            <div className="min-w-0 flex-1">
              <p className="font-bold break-words">{station.brand || station.name}</p>
              <p className="text-sm break-words text-muted-foreground">{stationAddress(station)}</p>
              <p className="text-sm text-muted-foreground">
                {station.dist.toLocaleString('de-DE')} km
                {!station.isOpen && ' · Geschlossen'}
              </p>
            </div>
            <ul className="shrink-0 text-right">
              {grades.map((grade) => {
                const price = stationPrice(station, grade)
                return (
                  price && (
                    <li key={grade}>
                      <span className="text-sm text-muted-foreground">{fuelLabels[grade]}</span>{' '}
                      <span className="font-heading text-lg font-medium">
                        {formatFuelPrice(price)}
                      </span>
                    </li>
                  )
                )
              })}
            </ul>
            <Button
              variant="ghost"
              aria-label={`Preisverlauf ${station.brand || station.name}, ${stationAddress(station)}`}
              className="-my-1 size-11 shrink-0 text-muted-foreground"
              onClick={() => setOpened(station)}
            >
              <ChartLine aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <p className="border-t px-4 py-2 text-xs text-muted-foreground">
        Entfernung ab {isExact ? place.data.name : `${place.data.name} (Ortsmitte)`}, Luftlinie, Stand {updated} Uhr. Daten von{' '}
        <a
          href="https://creativecommons.tankerkoenig.de/"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Tankerkönig
        </a>{' '}
        (
        <a
          href="https://creativecommons.org/licenses/by/4.0/deed.de"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          CC BY 4.0
        </a>
        )
        {isExact && (
          <>
            , Adresssuche von{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              OpenStreetMap
            </a>
          </>
        )}
      </p>
      {opened && (
        <FuelHistoryDialog
          station={opened}
          grades={grades}
          onClose={() => setOpened(undefined)}
        />
      )}
    </FactSection>
  )
}
