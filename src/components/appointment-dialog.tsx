import { useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { ReminderField } from '@/components/reminder-field'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import {
  type Appointment,
  appointmentCategories,
  appointmentRepeats,
  type AppointmentCategory,
  type AppointmentChange,
  categoryLabels,
} from '@/lib/agenda'
import { type Car, inspectionTitle } from '@/lib/car'
import { carsQuery } from '@/lib/cars'
import { repeatLabels } from '@/lib/dates'
import { newRow } from '@/lib/new-row'
import { adjustReminder, DEFAULT_REMINDER } from '@/lib/reminders'
import { vacationsQuery } from '@/lib/vacations'

interface AppointmentDialogProps {
  /** Without one, a new appointment is created. */
  appointment?: Appointment
  /** Preselected for a new appointment. */
  newCategory?: AppointmentCategory
  /** The car of a new inspection. */
  newCar?: Car
  today: string
  onChange: (change: AppointmentChange) => void
  onClose: () => void
}

export function AppointmentDialog({
  appointment,
  newCategory = 'general',
  newCar,
  today,
  onChange,
  onClose,
}: AppointmentDialogProps) {
  const [title, setTitle] = useState(() => {
    if (appointment) return appointment.title
    if (newCar) return inspectionTitle(newCar.name)
    return newCategory === 'general' ? '' : categoryLabels[newCategory]
  })
  const [date, setDate] = useState(appointment?.date ?? today)
  const [time, setTime] = useState(appointment?.time?.slice(0, 5) ?? '')
  const [category, setCategory] = useState(appointment?.category ?? newCategory)
  const [repeat, setRepeat] = useState(appointment?.repeat_unit ?? null)
  const [remindBefore, setRemindBefore] = useState(
    appointment ? appointment.remind_before : DEFAULT_REMINDER,
  )
  const people = useQuery(vacationsQuery).data
  const [chosenPersonId, setPersonId] = useState(appointment?.person_id ?? null)
  // Someone who was deleted meanwhile cannot be saved again.
  const personId =
    people && !people.some(({ id }) => id === chosenPersonId) ? null : chosenPersonId
  const cars = useQuery(carsQuery).data
  const [chosenCarId, setCarId] = useState(appointment ? appointment.car_id : newCar?.id)
  const carId = category === 'inspection' ? inspectedCarId(cars, chosenCarId) : null
  const [note, setNote] = useState(appointment?.note ?? '')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onChange({
      type: 'save',
      appointment: {
        ...(appointment ?? newRow()),
        title: title.trim(),
        date,
        time: time || null,
        note: note.trim(),
        category,
        remind_before: remindBefore,
        repeat_unit: repeat,
        person_id: personId,
        car_id: carId,
      },
    })
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle>{appointment ? 'Termin bearbeiten' : 'Neuer Termin'}</DialogTitle>
          <DialogDescription>Uhrzeit, Person und Notiz sind freiwillig.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="appointment-title">Titel</Label>
            <Input
              id="appointment-title"
              autoComplete="off"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="appointment-date">{repeat ? 'Erster Termin' : 'Datum'}</Label>
              {/* Without appearance-none, Safari on iPhone ignores the width. */}
              <Input
                id="appointment-date"
                type="date"
                required
                className="appearance-none"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </div>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="appointment-time">Uhrzeit</Label>
              <Input
                id="appointment-time"
                type="time"
                className="appearance-none"
                value={time}
                onChange={({ target }) => {
                  setTime(target.value)
                  setRemindBefore(adjustReminder(remindBefore, target.value))
                }}
              />
            </div>
          </div>
          {people && people.length > 0 && (
            <div className="grid gap-2">
              <Label htmlFor="appointment-person">Person</Label>
              <NativeSelect
                id="appointment-person"
                className="w-full"
                value={personId ?? ''}
                onChange={(event) => setPersonId(event.target.value || null)}
              >
                <NativeSelectOption value="">Keine bestimmte</NativeSelectOption>
                {people.map(({ id, name }) => (
                  <NativeSelectOption key={id} value={id}>
                    {name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="appointment-repeat">Wiederholen</Label>
            <NativeSelect
              id="appointment-repeat"
              className="w-full"
              value={repeat ?? ''}
              onChange={({ target }) =>
                setRepeat(appointmentRepeats.find((unit) => unit === target.value) ?? null)
              }
            >
              <NativeSelectOption value="">Nie</NativeSelectOption>
              {appointmentRepeats.map((unit) => (
                <NativeSelectOption key={unit} value={unit}>
                  {repeatLabels[unit][0]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {repeat && (
              <p className="text-sm text-muted-foreground">
                Änderungen gelten für alle Termine der Reihe.
              </p>
            )}
          </div>
          <ReminderField
            date={date}
            time={time}
            repeats={repeat !== null}
            value={remindBefore}
            onChange={setRemindBefore}
          />
          <div className="grid gap-2">
            <Label htmlFor="appointment-category">Kategorie</Label>
            <NativeSelect
              id="appointment-category"
              className="w-full"
              value={category}
              onChange={(event) => setCategory(event.target.value as AppointmentCategory)}
            >
              {appointmentCategories.map((category) => (
                <NativeSelectOption key={category} value={category}>
                  {categoryLabels[category]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          {category === 'inspection' && cars && cars.length > 0 && (
            <div className="grid gap-2">
              <Label htmlFor="appointment-car">Auto</Label>
              <NativeSelect
                id="appointment-car"
                className="w-full"
                value={carId ?? ''}
                onChange={(event) => setCarId(event.target.value || null)}
              >
                <NativeSelectOption value="">Keines der eingetragenen</NativeSelectOption>
                {cars.map(({ id, name }) => (
                  <NativeSelectOption key={id} value={id}>
                    {name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="appointment-note">Notiz</Label>
            <Textarea
              id="appointment-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <Button type="submit" className="h-11 text-base" disabled={!title.trim() || !date}>
            Speichern
          </Button>
          {appointment && (
            <DeleteButton
              title="Termin löschen?"
              description={`„${appointment.title}“ wird ${appointment.repeat_unit ? 'mit allen Wiederholungen ' : ''}für alle im Haushalt gelöscht.`}
              onConfirm={() => {
                onChange({ type: 'delete', id: appointment.id })
                onClose()
              }}
            />
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** The car to save. Undefined means that none was chosen yet, which is clear if there is only one. */
function inspectedCarId(cars: Car[] | undefined, chosen: string | null | undefined) {
  if (!cars) return chosen ?? null
  if (chosen === undefined) return cars.length === 1 ? cars[0].id : null
  // A car that was deleted meanwhile cannot be saved again.
  return cars.some(({ id }) => id === chosen) ? chosen : null
}
