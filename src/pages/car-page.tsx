import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { CarDialog } from '@/components/car-dialog'
import { ErrorText } from '@/components/error-text'
import { type FactList, Facts, FactSection } from '@/components/fact-section'
import { FuelStations } from '@/components/fuel-stations'
import { NextAppointment } from '@/components/next-appointment'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useToday } from '@/hooks/use-today'
import { findNext } from '@/lib/agenda'
import { appointmentsQuery, useChangeAppointments } from '@/lib/appointments'
import { type Car, formatMileage } from '@/lib/car'
import { carsQuery, useChangeCars } from '@/lib/cars'
import { formatLongDate } from '@/lib/dates'
import { formatEuros } from '@/lib/euros'
import { hasFuelPrices } from '@/lib/features'
import { CHANGE_ERROR } from '@/lib/messages'

export function CarPage() {
  const cars = useQuery(carsQuery)
  const appointments = useQuery(appointmentsQuery)
  const change = useChangeCars()
  const changeAppointments = useChangeAppointments()
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState<'new' | 'edit'>()
  const car = cars.data?.find(({ id }) => id === params.get('car')) ?? cars.data?.at(0)
  const edited = dialog === 'edit' ? car : undefined
  const showCar = (id: string) => setParams({ car: id }, { replace: true })

  return (
    <>
      <PageHeader
        title="Auto"
        action={
          car && (
            <Button
              variant="ghost"
              aria-label="Auto hinzufügen"
              className="size-11"
              disabled={!appointments.data}
              onClick={() => setDialog('new')}
            >
              <Plus aria-hidden />
            </Button>
          )
        }
      />
      {(change.isError || changeAppointments.isError) && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {!cars.data || !appointments.data ? (
        <QueryStatus queries={[cars, appointments]} />
      ) : car ? (
        <div className="grid gap-6">
          {cars.data.length > 1 && (
            <div role="group" aria-label="Auto auswählen" className="flex flex-wrap gap-2">
              {cars.data.map(({ id, name }) => (
                <Button
                  key={id}
                  variant={id === car.id ? 'default' : 'outline'}
                  aria-pressed={id === car.id}
                  className="h-11 max-w-full"
                  onClick={() => showCar(id)}
                >
                  <span className="truncate">{name}</span>
                </Button>
              ))}
            </div>
          )}
          <FactSection
            title="Fahrzeug"
            action={
              <Button variant="ghost" className="h-10" onClick={() => setDialog('edit')}>
                Ändern
              </Button>
            }
          >
            <p className="px-4 pt-3 font-heading text-xl font-medium break-words last:pb-3">
              {car.name}
            </p>
            <Facts facts={vehicleFacts(car)} />
          </FactSection>
          {/* The keys close what was opened for another car. */}
          {hasFuelPrices && <FuelStations key={`fuel-${car.id}`} fuel={car.fuel} />}
          <NextAppointment
            key={`inspection-${car.id}`}
            title="Nächster TÜV-Termin"
            category="inspection"
            today={today}
            car={car}
          />
          {hasFacts(technicalFacts(car)) && (
            <FactSection title="Technik">
              <Facts facts={technicalFacts(car)} />
            </FactSection>
          )}
          {hasFacts(insuranceFacts(car)) && (
            <FactSection title="Versicherung">
              <Facts facts={insuranceFacts(car)} />
            </FactSection>
          )}
        </div>
      ) : (
        <>
          <p className="py-6 text-center text-muted-foreground">Noch kein Auto eingetragen.</p>
          <Button className="h-11 w-full" onClick={() => setDialog('new')}>
            <Plus aria-hidden />
            Auto eintragen
          </Button>
        </>
      )}
      {dialog && appointments.data && (
        <CarDialog
          car={edited}
          inspection={
            edited && findNext(appointments.data, 'inspection', today, edited.id)
          }
          today={today}
          onChange={(carChange) => {
            change.mutate(carChange)
            if (carChange.type === 'save') showCar(carChange.car.id)
          }}
          onAppointmentChange={changeAppointments.mutate}
          onClose={() => setDialog(undefined)}
        />
      )}
    </>
  )
}

const vehicleFacts = (car: Car): FactList => [
  ['Kennzeichen', car.license_plate],
  ['Fahrgestellnummer', car.vin],
  ['Schlüsselnummer (HSN/TSN)', car.type_key],
  ['Erstzulassung', car.first_registration && formatLongDate(car.first_registration)],
  ['Gekauft am', car.purchase_date && formatLongDate(car.purchase_date)],
  ['Kilometerstand', car.mileage !== null && formatMileage(car.mileage)],
  ['Notiz', car.note],
]

const technicalFacts = (car: Car): FactList => [
  ['Kraftstoff', car.fuel],
  ['Motoröl', car.engine_oil],
  ['Reifengröße', car.tire_size],
  ['Reifendruck', car.tire_pressure],
]

const insuranceFacts = (car: Car): FactList => [
  ['Versicherer', car.insurer],
  ['Versicherungsnummer', car.insurance_number],
  ['Kosten pro Jahr', car.insurance_cost !== null && formatEuros(car.insurance_cost)],
  [
    'Pannenhilfe',
    car.breakdown_phone && (
      <a href={`tel:${car.breakdown_phone.replace(/\s/g, '')}`} className="text-primary underline">
        {car.breakdown_phone}
      </a>
    ),
  ],
]

const hasFacts = (facts: FactList) => facts.some(([, value]) => value)
