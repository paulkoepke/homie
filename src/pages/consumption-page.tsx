import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ErrorText } from '@/components/error-text'
import { MeterDialog, ReadingDialog } from '@/components/meter-dialogs'
import { meterIcons } from '@/components/meter-icon'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useToday } from '@/hooks/use-today'
import { formatLongDate } from '@/lib/dates'
import { CHANGE_ERROR } from '@/lib/messages'
import {
  consumptionUnit,
  currentConsumption,
  formatBalance,
  formatConsumption,
  type Meter,
  meterKinds,
  projectYear,
  sortReadings,
} from '@/lib/meter'
import { metersQuery, useChangeMeters } from '@/lib/meters'

export function ConsumptionPage() {
  const meters = useQuery(metersQuery)
  const change = useChangeMeters()
  const today = useToday()
  const navigate = useNavigate()
  const [isCreating, setIsCreating] = useState(false)
  const [readId, setReadId] = useState<string>()

  const sorted =
    meters.data?.toSorted(
      (a, b) =>
        meterKinds.indexOf(a.kind) - meterKinds.indexOf(b.kind) || a.name.localeCompare(b.name, 'de'),
    ) ?? []
  const read = sorted.find(({ id }) => id === readId)

  return (
    <>
      <PageHeader
        title="Verbrauch"
        action={
          <Button
            variant="ghost"
            aria-label="Neuer Zähler"
            className="size-11"
            disabled={!meters.data}
            onClick={() => setIsCreating(true)}
          >
            <Plus aria-hidden className="size-6" />
          </Button>
        }
      />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {!meters.data ? (
        <QueryStatus queries={[meters]} />
      ) : sorted.length === 0 ? (
        <div className="grid justify-items-center gap-4 py-6 text-center">
          <p className="text-muted-foreground">
            Legt eure Zähler an und tragt ab und zu den Stand ein. Die App rechnet den Verbrauch aus und
            schätzt, was im Jahr zusammenkommt.
          </p>
          <Button className="h-11 text-base" onClick={() => setIsCreating(true)}>
            <Plus aria-hidden />
            Neuer Zähler
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3">
          {sorted.map((meter) => (
            <li key={meter.id}>
              <MeterCard meter={meter} today={today} onRead={() => setReadId(meter.id)} />
            </li>
          ))}
        </ul>
      )}
      {isCreating && (
        <MeterDialog
          onChange={change.mutate}
          onSaved={(id) => void navigate(`/consumption/${id}`)}
          onClose={() => setIsCreating(false)}
        />
      )}
      {read && (
        <ReadingDialog
          meter={read}
          today={today}
          onChange={change.mutate}
          onClose={() => setReadId(undefined)}
        />
      )}
    </>
  )
}

interface MeterCardProps {
  meter: Meter
  today: string
  onRead: () => void
}

function MeterCard({ meter, today, onRead }: MeterCardProps) {
  const Icon = meterIcons[meter.kind]
  const current = currentConsumption(meter)
  const projection = projectYear(meter, today)
  const last = sortReadings(meter.meter_readings).at(-1)
  const unit = consumptionUnit(meter)

  return (
    <div className="flex items-center rounded-xl border bg-card pr-2">
      <Link
        to={`/consumption/${meter.id}`}
        className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4"
      >
        <Icon aria-hidden className="size-6 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block font-heading text-lg font-medium break-words">{meter.name}</span>
          {current && (
            <span className="block">{formatConsumption(current.perDay, unit)} pro Tag</span>
          )}
          {projection && (
            <span className="block text-sm text-muted-foreground">
              {projection.balance !== undefined
                ? `Voraussichtlich ${formatBalance(projection.balance)}`
                : `Rund ${formatConsumption(projection.amount, unit)} im Jahr`}
            </span>
          )}
          <span className="block text-sm text-muted-foreground">
            {last ? `Abgelesen am ${formatLongDate(last.date)}` : 'Noch nicht abgelesen'}
          </span>
        </span>
      </Link>
      <Button
        variant="ghost"
        className="h-11"
        aria-label={`Stand für ${meter.name} eintragen`}
        onClick={onRead}
      >
        <Plus aria-hidden />
        Stand
      </Button>
    </div>
  )
}
