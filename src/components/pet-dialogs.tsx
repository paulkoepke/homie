import { useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { ImageField } from '@/components/image-field'
import { ReminderField } from '@/components/reminder-field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { CENTERED } from '@/lib/image-position'
import { newRow } from '@/lib/new-row'
import { type Pet, type PetChange, type PetTreatment, petSpecies, speciesLabels } from '@/lib/pet'
import { TREATMENT_REMINDER } from '@/lib/reminders'
import { parseAmount } from '@/lib/units'

interface DialogProps {
  today: string
  onChange: (change: PetChange) => void
  onClose: () => void
}

interface PetDialogProps extends DialogProps {
  /** Without one, a new pet is created. */
  pet?: Pet
  /** Called after the pet itself was saved, null removes the photo. */
  onChangePhoto: (id: string, image: Blob | null) => void
}

export function PetDialog({ pet, today, onChange, onChangePhoto, onClose }: PetDialogProps) {
  const [image, setImage] = useState<Blob | null>()
  const [position, setPosition] = useState(pet?.image_position ?? CENTERED)
  const [name, setName] = useState(pet?.name ?? '')
  const [species, setSpecies] = useState(pet?.species ?? '')
  const [birthday, setBirthday] = useState(pet?.birthday ?? '')

  function save() {
    const { id, created_at } = pet ?? newRow()
    onChange({
      type: 'save',
      pet: {
        id,
        created_at,
        name: name.trim(),
        species: petSpecies.find((value) => value === species) ?? null,
        birthday: birthday || null,
        image_position: position,
      },
    })
    if (image !== undefined) onChangePhoto(id, image)
  }

  return (
    <FormDialog
      title={pet ? 'Haustier bearbeiten' : 'Haustier eintragen'}
      disabled={!name.trim() || !species}
      onSubmit={save}
      onClose={onClose}
      footer={
        pet && (
          <DeleteButton
            title="Haustier löschen?"
            description={`„${pet.name}“ wird mit allen Gewichten und Behandlungen für alle im Haushalt gelöscht. Tierarzttermine bleiben unter „Termine“ stehen.`}
            onConfirm={() => {
              onChange({ type: 'delete', id: pet.id })
              onClose()
            }}
          />
        )
      }
    >
      <ImageField
        path={pet?.image_path ?? null}
        value={image}
        onChange={setImage}
        position={position}
        onChangePosition={setPosition}
      />
      <div className="grid gap-2">
        <Label htmlFor="pet-name">Name</Label>
        <Input
          id="pet-name"
          autoComplete="off"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="pet-species">Tierart</Label>
        <NativeSelect
          id="pet-species"
          className="w-full"
          value={species}
          onChange={(event) => setSpecies(event.target.value)}
        >
          <NativeSelectOption value="" disabled>
            Bitte wählen
          </NativeSelectOption>
          {petSpecies.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {speciesLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-2">
        <DateField label="Geburtstag" max={today} value={birthday} onChange={setBirthday} />
        <p className="text-sm text-muted-foreground">
          Nicht nötig. Ungefähr reicht, falls ihr ihn nicht genau wisst.
        </p>
      </div>
    </FormDialog>
  )
}

export function WeightDialog({ pet, today, onChange, onClose }: DialogProps & { pet: Pet }) {
  const [weight, setWeight] = useState('')
  const [date, setDate] = useState(today)
  const kilograms = parseAmount(weight)

  return (
    <FormDialog
      title={`Gewicht von ${pet.name}`}
      disabled={!kilograms || !date}
      onSubmit={() =>
        kilograms &&
        onChange({ type: 'add-weight', weight: { ...newRow(), pet_id: pet.id, date, kilograms } })
      }
      onClose={onClose}
    >
      <div className="grid gap-2">
        <Label htmlFor="weight">Gewicht in kg</Label>
        <Input
          id="weight"
          aria-invalid={kilograms === undefined}
          inputMode="decimal"
          autoComplete="off"
          placeholder="z. B. 4,35"
          value={weight}
          onChange={(event) => setWeight(event.target.value)}
        />
        {kilograms === undefined && (
          <ErrorText>Bitte gib das Gewicht als Zahl ein, zum Beispiel 4,35.</ErrorText>
        )}
      </div>
      <DateField label="Gewogen am" max={today} value={date} onChange={setDate} />
    </FormDialog>
  )
}

interface TreatmentDialogProps extends DialogProps {
  pet: Pet
  /** Without one, a new treatment is created. */
  treatment?: PetTreatment
}

export function TreatmentDialog({ pet, treatment, today, onChange, onClose }: TreatmentDialogProps) {
  const [name, setName] = useState(treatment?.name ?? '')
  const [lastDate, setLastDate] = useState(treatment?.last_date ?? '')
  const [dueDate, setDueDate] = useState(treatment?.due_date ?? '')
  const [remindBefore, setRemindBefore] = useState(
    treatment?.due_date ? treatment.remind_before : TREATMENT_REMINDER,
  )

  function save() {
    onChange({
      type: 'save-treatment',
      treatment: {
        ...(treatment ?? { ...newRow(), pet_id: pet.id }),
        name: name.trim(),
        last_date: lastDate || null,
        due_date: dueDate || null,
        remind_before: dueDate ? remindBefore : null,
      },
    })
  }

  return (
    <FormDialog
      title={treatment ? 'Behandlung bearbeiten' : `Behandlung für ${pet.name}`}
      disabled={!name.trim() || (!lastDate && !dueDate)}
      onSubmit={save}
      onClose={onClose}
      footer={
        treatment && (
          <DeleteButton
            title="Behandlung löschen?"
            description={`„${treatment.name}“ wird für alle im Haushalt gelöscht.`}
            onConfirm={() => {
              onChange({ type: 'delete-treatment', id: treatment.id })
              onClose()
            }}
          />
        )
      }
    >
      <TextField
        label="Behandlung"
        placeholder="z. B. Wurmkur oder Impfung"
        value={name}
        onChange={setName}
      />
      <DateField label="Zuletzt am" max={today} value={lastDate} onChange={setLastDate} />
      <DateField
        label="Nächstes Mal fällig am"
        min={lastDate || undefined}
        value={dueDate}
        onChange={setDueDate}
      />
      <p className="text-sm text-muted-foreground">Mindestens eines der beiden Daten ist nötig.</p>
      {dueDate && (
        <ReminderField date={dueDate} time="" value={remindBefore} onChange={setRemindBefore} />
      )}
    </FormDialog>
  )
}
