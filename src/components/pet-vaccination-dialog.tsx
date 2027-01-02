import { useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { ReminderField } from '@/components/reminder-field'
import { Button } from '@/components/ui/button'
import { VaccineField } from '@/components/vaccine-field'
import { formatLongDate } from '@/lib/dates'
import { newRow } from '@/lib/new-row'
import type { Pet, PetChange } from '@/lib/pet'
import {
  petDiseaseName,
  petDiseases,
  type PetVaccination,
  petVaccineProducts,
} from '@/lib/pet-vaccines'
import { VACCINATION_REMINDER } from '@/lib/reminders'

interface PetVaccinationDialogProps {
  pet: Pet
  /** Without one, a new vaccination is created. */
  vaccination?: PetVaccination
  /** Filled in for a new one. */
  initial?: Partial<PetVaccination>
  today: string
  onChange: (change: PetChange) => void
  /** Called after saving a new one to add another sticker from the same day. */
  onAddNext?: (initial: Partial<PetVaccination>) => void
  onClose: () => void
}

/** One sticker in the vaccination card of a pet. */
export function PetVaccinationDialog({
  pet,
  vaccination,
  initial,
  today,
  onChange,
  onAddNext,
  onClose,
}: PetVaccinationDialogProps) {
  const start = vaccination ?? initial
  const [vaccine, setVaccine] = useState(start?.vaccine ?? '')
  const [date, setDate] = useState(start?.date ?? today)
  const [diseases, setDiseases] = useState<string[]>(start?.diseases ?? [])
  const [validFrom, setValidFrom] = useState(start?.valid_from ?? '')
  const [validUntil, setValidUntil] = useState(start?.valid_until ?? '')
  const [remindBefore, setRemindBefore] = useState(
    vaccination?.valid_until ? vaccination.remind_before : VACCINATION_REMINDER,
  )
  const [batch, setBatch] = useState(start?.batch ?? '')
  const [practice, setPractice] = useState(start?.practice ?? '')

  const fromTooEarly = validFrom !== '' && validFrom < date
  const untilTooEarly = validUntil !== '' && validUntil <= (validFrom || date)
  const disabled =
    !date || date > today || diseases.length === 0 || fromTooEarly || untilTooEarly
  // Also shows what was entered before the species was changed.
  const options = [...new Set<string>([...petDiseases(pet.species), ...diseases])]

  const save = () =>
    onChange({
      type: 'save-vaccination',
      vaccination: {
        ...(vaccination ?? { ...newRow(), pet_id: pet.id }),
        date,
        diseases,
        vaccine: vaccine.trim(),
        batch: batch.trim(),
        practice: practice.trim(),
        valid_from: validFrom || null,
        valid_until: validUntil || null,
        remind_before: validUntil ? remindBefore : null,
      },
    })

  return (
    <FormDialog
      title={vaccination ? 'Impfung bearbeiten' : `Impfung für ${pet.name}`}
      disabled={disabled}
      onSubmit={save}
      onClose={onClose}
      footer={
        vaccination ? (
          <DeleteButton
            title="Impfung löschen?"
            description={`Der Eintrag vom ${formatLongDate(vaccination.date)} wird für alle im Haushalt gelöscht.`}
            onConfirm={() => {
              onChange({ type: 'delete-vaccination', id: vaccination.id })
              onClose()
            }}
          />
        ) : (
          onAddNext && (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={disabled}
              onClick={() => {
                save()
                onAddNext({ date, practice })
              }}
            >
              Speichern und nächsten Aufkleber eintragen
            </Button>
          )
        )
      }
    >
      <VaccineField
        placeholder="Name auf dem Aufkleber"
        products={petVaccineProducts(pet.species)}
        diseaseName={petDiseaseName}
        value={vaccine}
        onChange={setVaccine}
        onPick={(product) => {
          setVaccine(product.name)
          setDiseases(product.diseases)
        }}
      />
      <DateField label="Impfdatum" max={today} value={date} onChange={setDate} />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Gegen</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((disease) => (
            <Button
              key={disease}
              type="button"
              variant={diseases.includes(disease) ? 'default' : 'outline'}
              className="h-10"
              aria-pressed={diseases.includes(disease)}
              onClick={() =>
                setDiseases(
                  diseases.includes(disease)
                    ? diseases.filter((other) => other !== disease)
                    : [...diseases, disease],
                )
              }
            >
              {petDiseaseName(disease)}
            </Button>
          ))}
        </div>
      </fieldset>
      {(diseases.includes('rabies') || validFrom) && (
        <div className="grid gap-2">
          <DateField
            label="Gültig ab (optional)"
            min={date}
            value={validFrom}
            onChange={setValidFrom}
          />
          {fromTooEarly && <ErrorText>Das darf nicht vor dem Impfdatum liegen.</ErrorText>}
        </div>
      )}
      <div className="grid gap-2">
        <DateField
          label="Gültig bis (optional)"
          min={validFrom || date}
          value={validUntil}
          onChange={setValidUntil}
        />
        {untilTooEarly && <ErrorText>Das muss nach dem Beginn liegen.</ErrorText>}
      </div>
      {validUntil && (
        <ReminderField
          date={validUntil}
          time=""
          value={remindBefore}
          onChange={setRemindBefore}
        />
      )}
      <TextField label="Charge (optional)" maxLength={50} value={batch} onChange={setBatch} />
      <TextField
        label="Praxis (optional)"
        maxLength={200}
        value={practice}
        onChange={setPractice}
      />
    </FormDialog>
  )
}
