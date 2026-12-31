import { type ReactNode, useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import {
  type Appointment,
  type AppointmentChange,
  rescheduleChange,
} from '@/lib/agenda'
import {
  type Car,
  type CarChange,
  inspectionTitle,
  normalizePlate,
  normalizeVin,
  parseMileage,
} from '@/lib/car'
import { formatEuros, parseEuros } from '@/lib/euros'
import { fuelOptions } from '@/lib/fuel'
import { newRow } from '@/lib/new-row'
import { inspectionReminder } from '@/lib/reminders'

const VIN_LENGTH = 17

/** What is typed into the form, before it is checked. */
function formValues(car?: Car) {
  return {
    name: car?.name ?? '',
    license_plate: car?.license_plate ?? '',
    vin: car?.vin ?? '',
    type_key: car?.type_key ?? '',
    first_registration: car?.first_registration ?? '',
    purchase_date: car?.purchase_date ?? '',
    mileage: car?.mileage?.toLocaleString('de-DE') ?? '',
    fuel: car?.fuel ?? '',
    engine_oil: car?.engine_oil ?? '',
    tire_size: car?.tire_size ?? '',
    tire_pressure: car?.tire_pressure ?? '',
    insurer: car?.insurer ?? '',
    insurance_number: car?.insurance_number ?? '',
    insurance_cost: car?.insurance_cost != null ? formatEuros(car.insurance_cost) : '',
    breakdown_phone: car?.breakdown_phone ?? '',
    note: car?.note ?? '',
  }
}
type FormValues = ReturnType<typeof formValues>

function toCar(
  values: FormValues,
  mileage: number | null,
  insuranceCost: number | null,
  car?: Car,
): Car {
  return {
    ...(car ?? newRow()),
    name: values.name.trim(),
    license_plate: normalizePlate(values.license_plate),
    vin: normalizeVin(values.vin),
    type_key: values.type_key.trim().toUpperCase(),
    first_registration: values.first_registration || null,
    purchase_date: values.purchase_date || null,
    mileage,
    fuel: values.fuel.trim(),
    engine_oil: values.engine_oil.trim(),
    tire_size: values.tire_size.trim(),
    tire_pressure: values.tire_pressure.trim(),
    insurer: values.insurer.trim(),
    insurance_number: values.insurance_number.trim(),
    insurance_cost: insuranceCost,
    breakdown_phone: values.breakdown_phone.trim(),
    note: values.note.trim(),
  }
}

interface CarDialogProps {
  /** Without one, a new car is created. */
  car?: Car
  /** The next inspection of this car, which is an appointment. */
  inspection?: Appointment
  today: string
  onChange: (change: CarChange) => void
  onAppointmentChange: (change: AppointmentChange) => void
  onClose: () => void
}

export function CarDialog({
  car,
  inspection,
  today,
  onChange,
  onAppointmentChange,
  onClose,
}: CarDialogProps) {
  const [inspectionDate, setInspectionDate] = useState(inspection?.date ?? '')
  const [values, setValues] = useState(() => formValues(car))
  const mileage = parseMileage(values.mileage)
  const insuranceCost = parseEuros(values.insurance_cost)
  const vinLength = normalizeVin(values.vin).length

  /** Connects a field of the form with its value. */
  const field = (key: keyof FormValues) => ({
    value: values[key],
    onChange: (value: string) => setValues((values) => ({ ...values, [key]: value })),
  })

  function save() {
    if (mileage === undefined || insuranceCost === undefined) return
    const saved = toCar(values, mileage, insuranceCost, car)
    // First the car, the inspection points to it.
    onChange({ type: 'save', car: saved })
    const appointmentChange = rescheduleChange(inspection, inspectionDate, {
      ...newRow(),
      title: inspectionTitle(saved.name),
      time: null,
      category: 'inspection',
      remind_before: inspectionReminder(inspectionDate, new Date()),
      repeat_unit: null,
      person_id: null,
      car_id: saved.id,
      note: '',
    })
    if (appointmentChange) onAppointmentChange(appointmentChange)
  }

  return (
    <FormDialog
      title={car ? 'Auto bearbeiten' : 'Auto eintragen'}
      disabled={!values.name.trim() || mileage === undefined || insuranceCost === undefined}
      onSubmit={save}
      onClose={onClose}
      footer={
        car && (
          <DeleteButton
            title="Auto löschen?"
            description={`„${car.name}“ wird für alle im Haushalt gelöscht. TÜV-Termine bleiben unter „Termine“ stehen.`}
            onConfirm={() => {
              onChange({ type: 'delete', id: car.id })
              onClose()
            }}
          />
        )
      }
    >
      <p className="text-sm text-muted-foreground">Nur die Bezeichnung ist nötig.</p>
      <TextField label="Bezeichnung" placeholder="z. B. VW Golf" {...field('name')} />
      <TextField label="Kennzeichen" autoCapitalize="characters" {...field('license_plate')} />
      <div className="grid gap-2">
        <DateField
          label="Nächster TÜV"
          min={today}
          value={inspectionDate}
          onChange={setInspectionDate}
        />
        <p className="text-sm text-muted-foreground">Steht dann auch unter „Termine“.</p>
      </div>
      <TextField
        label="Fahrgestellnummer (FIN)"
        autoCapitalize="characters"
        hint={
          <>
            Steht im Fahrzeugschein bei „E“ und hat {VIN_LENGTH} Zeichen
            {vinLength > 0 && vinLength !== VIN_LENGTH && `, aktuell sind es ${vinLength}`}.
          </>
        }
        {...field('vin')}
      />
      <TextField
        label="Schlüsselnummer (HSN/TSN)"
        autoCapitalize="characters"
        hint="Steht im Fahrzeugschein bei „2.1“ und „2.2“."
        {...field('type_key')}
      />
      <div className="grid grid-cols-2 gap-2">
        <DateField label="Erstzulassung" max={today} {...field('first_registration')} />
        <DateField label="Kaufdatum" max={today} {...field('purchase_date')} />
      </div>
      <TextField
        label="Kilometerstand"
        inputMode="numeric"
        aria-invalid={mileage === undefined}
        {...field('mileage')}
      />
      {mileage === undefined && (
        <ErrorText>Bitte gib ganze Kilometer ein, zum Beispiel 84500.</ErrorText>
      )}

      <GroupTitle>Technik</GroupTitle>
      <div className="grid gap-2">
        <Label htmlFor="car-fuel">Kraftstoff</Label>
        <NativeSelect
          id="car-fuel"
          className="w-full"
          value={values.fuel}
          onChange={(event) => field('fuel').onChange(event.target.value)}
        >
          <NativeSelectOption value="">Keine Angabe</NativeSelectOption>
          {/* It was free text before, which stays until something else is chosen. */}
          {[...new Set([...fuelOptions, car?.fuel ?? ''])].filter(Boolean).map((fuel) => (
            <NativeSelectOption key={fuel} value={fuel}>
              {fuel}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <TextField label="Motoröl" placeholder="z. B. 5W-30" {...field('engine_oil')} />
      <TextField label="Reifengröße" placeholder="z. B. 205/55 R16" {...field('tire_size')} />
      <TextField
        label="Reifendruck"
        placeholder="z. B. vorne 2,3, hinten 2,5 bar"
        {...field('tire_pressure')}
      />

      <GroupTitle>Versicherung</GroupTitle>
      <TextField label="Versicherer" {...field('insurer')} />
      <TextField label="Versicherungsnummer" {...field('insurance_number')} />
      <TextField
        label="Kosten pro Jahr in €"
        inputMode="decimal"
        aria-invalid={insuranceCost === undefined}
        {...field('insurance_cost')}
      />
      {insuranceCost === undefined && (
        <ErrorText>Bitte gib den Betrag als Zahl ein, zum Beispiel 640,50.</ErrorText>
      )}
      <TextField label="Pannenhilfe (Telefon)" type="tel" {...field('breakdown_phone')} />

      <GroupTitle>Sonstiges</GroupTitle>
      <div className="grid gap-2">
        <Label htmlFor="car-note">Notiz</Label>
        <Textarea
          id="car-note"
          value={values.note}
          onChange={(event) => field('note').onChange(event.target.value)}
        />
      </div>
    </FormDialog>
  )
}

function GroupTitle({ children }: { children: ReactNode }) {
  return <h3 className="mt-2 border-t pt-4 font-bold text-primary">{children}</h3>
}
