import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ConsumptionChart } from '@/components/consumption-chart'
import { ErrorText } from '@/components/error-text'
import { Fact, type FactList, Facts, FactSection } from '@/components/fact-section'
import { MeterDialog, ReadingDialog } from '@/components/meter-dialogs'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useToday } from '@/hooks/use-today'
import { addDays, formatDate, formatLongDate } from '@/lib/dates'
import { formatEuros } from '@/lib/euros'
import { CHANGE_ERROR } from '@/lib/messages'
import {
  consumptionUnit,
  currentConsumption,
  formatBalance,
  formatConsumption,
  formatNumber,
  formatReading,
  kindLabels,
  type Meter,
  type MeterReading,
  monthlyConsumption,
  monthNote,
  priceUnit,
  projectYear,
  sortReadings,
  yearComparison,
} from '@/lib/meter'
import { metersQuery, useChangeMeters } from '@/lib/meters'

const SHOWN_READINGS = 5

export function MeterPage() {
  const { id } = useParams()
  const meters = useQuery(metersQuery)
  const change = useChangeMeters()
  const today = useToday()
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'edit' | 'new-reading' | MeterReading>()

  const meter = meters.data?.find((meter) => meter.id === id)
  if (!meter) {
    return (
      <>
        <PageHeader title="Zähler" backTo="/consumption" />
        {meters.data ? (
          <p className="text-muted-foreground">Diesen Zähler gibt es nicht mehr.</p>
        ) : (
          <QueryStatus queries={[meters]} />
        )}
      </>
    )
  }

  const unit = consumptionUnit(meter)
  const readings = sortReadings(meter.meter_readings).toReversed()
  const months = monthlyConsumption(meter)
  const dialogProps = { onChange: change.mutate, onClose: () => setDialog(undefined) }

  return (
    <>
      <PageHeader title={meter.name} backTo="/consumption" />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      <div className="grid gap-6">
        <Button className="h-11 text-base" onClick={() => setDialog('new-reading')}>
          <Plus aria-hidden />
          Stand eintragen
        </Button>
        {readings.length < 2 && (
          <p className="text-center text-muted-foreground">
            {readings.length === 0
              ? 'Trag den ersten Stand ein, gern auch einen älteren von der letzten Rechnung.'
              : 'Ab dem zweiten Stand siehst du hier den Verbrauch.'}
          </p>
        )}
        <CurrentSection meter={meter} unit={unit} />
        {months.length > 0 && (
          <FactSection title="Verbrauch pro Monat">
            <ConsumptionChart label={meter.name} months={months} unit={unit} />
            <details className="border-t">
              <summary className="min-h-11 cursor-pointer px-4 py-2.5 text-sm text-muted-foreground">
                Alle Monate ({months.length})
              </summary>
              <ul className="divide-y border-t">
                {months.toReversed().map((entry) => (
                  <li key={entry.month} className="flex justify-between gap-3 px-4 py-2">
                    <span>
                      {formatDate(entry.month, { month: 'long', year: 'numeric' })}
                      {monthNote(entry) && (
                        <span className="text-sm text-muted-foreground"> ({monthNote(entry)})</span>
                      )}
                    </span>
                    <span className="tabular-nums">{formatConsumption(entry.amount, unit)}</span>
                  </li>
                ))}
              </ul>
            </details>
          </FactSection>
        )}
        <ProjectionSection meter={meter} unit={unit} today={today} />
        {readings.length > 0 && (
          <FactSection title="Ablesungen">
            <ReadingList
              readings={readings.slice(0, SHOWN_READINGS)}
              unit={meter.unit}
              onOpen={setDialog}
            />
            {readings.length > SHOWN_READINGS && (
              <details className="border-t">
                <summary className="min-h-11 cursor-pointer px-4 py-2.5 text-sm text-muted-foreground">
                  Frühere Ablesungen ({readings.length - SHOWN_READINGS})
                </summary>
                <div className="border-t">
                  <ReadingList
                    readings={readings.slice(SHOWN_READINGS)}
                    unit={meter.unit}
                    onOpen={setDialog}
                  />
                </div>
              </details>
            )}
          </FactSection>
        )}
        <FactSection
          title="Zähler"
          action={
            <Button variant="ghost" className="h-10" onClick={() => setDialog('edit')}>
              Ändern
            </Button>
          }
        >
          <Facts facts={meterFacts(meter)} />
        </FactSection>
      </div>
      {dialog === 'edit' && (
        <MeterDialog
          meter={meter}
          onDeleted={() => void navigate('/consumption', { replace: true })}
          {...dialogProps}
        />
      )}
      {dialog === 'new-reading' && <ReadingDialog meter={meter} today={today} {...dialogProps} />}
      {typeof dialog === 'object' && (
        <ReadingDialog meter={meter} reading={dialog} today={today} {...dialogProps} />
      )}
    </>
  )
}

interface SectionProps {
  meter: Meter
  unit: string
}

function CurrentSection({ meter, unit }: SectionProps) {
  const current = currentConsumption(meter)
  if (!current) return null
  const comparison = yearComparison(meter)
  const percent = comparison && Math.round(comparison.percent)
  return (
    <FactSection title="Aktueller Verbrauch">
      <Fact
        value={`${formatConsumption(current.perDay, unit)} pro Tag`}
        detail={`${formatConsumption(current.amount, unit)} vom ${formatLongDate(current.from)} bis ${formatLongDate(current.to)}`}
      />
      {comparison && percent !== undefined && (
        <p className="border-t px-4 py-3 text-sm">
          {percent === 0
            ? 'Genauso viel'
            : `${Math.abs(percent)} % ${percent < 0 ? 'weniger' : 'mehr'}`}{' '}
          als im Vorjahr
          <span className="block text-muted-foreground">
            Vom {formatLongDate(comparison.from)} bis {formatLongDate(comparison.to)}, verglichen mit
            derselben Zeit davor
          </span>
        </p>
      )}
    </FactSection>
  )
}

function ProjectionSection({ meter, unit, today }: SectionProps & { today: string }) {
  const projection = projectYear(meter, today)
  if (!projection) {
    if (meter.meter_readings.length < 2) return null
    return (
      <FactSection title="Hochrechnung">
        <p className="px-4 py-3 text-muted-foreground">
          Dafür braucht es noch etwas mehr Zeit zwischen den Ablesungen.
        </p>
      </FactSection>
    )
  }

  const { from, to, amount, rough, cost, balance } = projection
  return (
    <FactSection title="Hochrechnung">
      <Fact
        value={balance === undefined ? `Rund ${formatConsumption(amount, unit)}` : capitalize(formatBalance(balance))}
        detail={`Abrechnung vom ${formatLongDate(from)} bis ${formatLongDate(addDays(to, -1))}`}
      />
      {(cost !== undefined || balance !== undefined) && (
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t px-4 py-3">
          <dt className="text-muted-foreground">Verbrauch</dt>
          <dd className="text-right tabular-nums">{formatConsumption(amount, unit)}</dd>
          <dt className="text-muted-foreground">Kosten mit Grundpreis</dt>
          <dd className="text-right tabular-nums">{formatEuros(cost ?? 0)}</dd>
          {meter.installment !== null && (
            <>
              <dt className="text-muted-foreground">12 Abschläge</dt>
              <dd className="text-right tabular-nums">{formatEuros(meter.installment * 12)}</dd>
            </>
          )}
        </dl>
      )}
      <p className="border-t px-4 py-3 text-sm text-muted-foreground">
        {rough && 'Noch sehr grob, weil es erst wenige Ablesungen gibt. '}
        {meter.seasonal
          ? 'Berücksichtigt, dass im Winter mehr geheizt wird, mit Durchschnittswerten für Deutschland.'
          : 'Der Rest des Jahres ist mit dem Verbrauch der letzten Zeit gerechnet.'}
        {cost !== undefined && ' Gerechnet mit dem heutigen Preis für das ganze Jahr.'}
      </p>
    </FactSection>
  )
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

interface ReadingListProps {
  readings: MeterReading[]
  unit: string
  onOpen: (reading: MeterReading) => void
}

function ReadingList({ readings, unit, onOpen }: ReadingListProps) {
  return (
    <ul className="divide-y">
      {readings.map((reading) => (
        <li key={reading.id}>
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left"
            onClick={() => onOpen(reading)}
          >
            <span className="tabular-nums">
              {formatReading(reading.value, unit)}
              {reading.new_start !== null && (
                <span className="block text-sm text-muted-foreground">
                  Zähler gewechselt, neuer ab {formatReading(reading.new_start, unit)}
                </span>
              )}
            </span>
            <span className="text-sm text-muted-foreground">{formatLongDate(reading.date)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function meterFacts(meter: Meter): FactList {
  const perUnit = priceUnit(meter)
  const price = meter.unit_price
  return [
    ['Art', kindLabels[meter.kind]],
    ['Zählernummer', meter.number],
    [
      'Preis',
      price !== null &&
        (perUnit === 'kWh'
          ? `${formatNumber(Number((price * 100).toFixed(4)))} Cent pro kWh`
          : `${formatNumber(price)} € pro ${perUnit}`),
    ],
    ['Grundpreis', meter.base_price !== null && `${formatEuros(meter.base_price)} pro Monat`],
    ['Abschlag', meter.installment !== null && `${formatEuros(meter.installment)} pro Monat`],
    [
      'Brennwert und Zustandszahl',
      meter.calorific_value !== null &&
        meter.state_number !== null &&
        `${formatNumber(meter.calorific_value)} und ${formatNumber(meter.state_number)}`,
    ],
    ['Erinnerung', meter.remind_day !== null && `Am ${meter.remind_day}. jedes Monats`],
  ]
}
