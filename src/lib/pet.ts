import type { AgendaEntry } from '@/lib/agenda'
import { Constants } from '@/lib/database.types'
import { formatLongDate } from '@/lib/dates'
import type { Row } from '@/lib/row'

export type PetWeight = Row<'pet_weights'>
export type PetTreatment = Row<'pet_treatments'>
export type Pet = Row<'pets'> & {
  pet_weights: PetWeight[]
  /** Missing in data that an earlier version of the app kept on the device. */
  pet_treatments?: PetTreatment[]
}

export type PetSpecies = NonNullable<Pet['species']>

export const petSpecies = Constants.public.Enums.pet_species

export const speciesLabels: Record<PetSpecies, string> = {
  dog: 'Hund',
  cat: 'Katze',
  rabbit: 'Kaninchen',
}

/** A change to a pet that can be stored and sent later. */
export type PetChange =
  // The photo needs a connection and is saved on its own, see useSavePetPhoto.
  | { type: 'save'; pet: Omit<Pet, 'pet_weights' | 'pet_treatments' | 'image_path'> }
  | { type: 'delete'; id: string }
  | { type: 'add-weight'; weight: PetWeight }
  | { type: 'delete-weight'; id: string }
  | { type: 'save-treatment'; treatment: PetTreatment }
  | { type: 'delete-treatment'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applyPetChange(pets: Pet[], change: PetChange): Pet[] {
  switch (change.type) {
    case 'save': {
      const known = pets.find(({ id }) => id === change.pet.id)
      const others = pets.filter((pet) => pet !== known)
      const { image_path = null, pet_weights = [], pet_treatments = [] } = known ?? {}
      return [...others, { ...change.pet, image_path, pet_weights, pet_treatments }]
    }
    case 'delete':
      return pets.filter(({ id }) => id !== change.id)
    case 'add-weight':
      return pets.map((pet) => {
        if (pet.id !== change.weight.pet_id) return pet
        const others = pet.pet_weights.filter(({ id }) => id !== change.weight.id)
        return { ...pet, pet_weights: [...others, change.weight] }
      })
    case 'delete-weight':
      return pets.map((pet) => ({
        ...pet,
        pet_weights: pet.pet_weights.filter(({ id }) => id !== change.id),
      }))
    case 'save-treatment':
      return pets.map((pet) => {
        if (pet.id !== change.treatment.pet_id) return pet
        const others = (pet.pet_treatments ?? []).filter(({ id }) => id !== change.treatment.id)
        return { ...pet, pet_treatments: [...others, change.treatment] }
      })
    case 'delete-treatment':
      return pets.map((pet) => ({
        ...pet,
        pet_treatments: (pet.pet_treatments ?? []).filter(({ id }) => id !== change.id),
      }))
  }
}

/** What is due first comes first, and what has no due date last. */
export const sortTreatments = (treatments: PetTreatment[]) =>
  treatments.toSorted(
    (a, b) =>
      (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.name.localeCompare(b.name, 'de'),
  )

/** "Fällig am 4. Januar 2027". Both dates are "YYYY-MM-DD". */
export function formatDue(dueDate: string, today: string): string {
  if (dueDate === today) return 'Heute fällig'
  return `${dueDate < today ? 'Überfällig seit' : 'Fällig am'} ${formatLongDate(dueDate)}`
}

/** What pets need next, to be shown among the appointments. Stays on today while it is overdue. */
export const treatmentEntries = (pets: Pet[], today: string): AgendaEntry[] =>
  pets.flatMap((pet) =>
    (pet.pet_treatments ?? []).flatMap(({ id, name, due_date }) =>
      due_date
        ? [
            {
              id,
              title: `${name} für ${pet.name}`,
              date: due_date < today ? today : due_date,
              time: null,
              note: due_date < today ? formatDue(due_date, today) : '',
              category: 'vet' as const,
              url: '/pet',
            },
          ]
        : [],
    ),
  )

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`

/** "3 Jahre und 4 Monate". Both dates are "YYYY-MM-DD". */
export function formatAge(birthday: string, today: string): string {
  const [birthYear, birthMonth, birthDay] = birthday.split('-').map(Number)
  const [year, month, day] = today.split('-').map(Number)
  const months = (year - birthYear) * 12 + month - birthMonth - (day < birthDay ? 1 : 0)
  if (months < 1) return 'Unter 1 Monat'
  const parts = [
    months >= 12 && count(Math.floor(months / 12), 'Jahr', 'Jahre'),
    months % 12 > 0 && count(months % 12, 'Monat', 'Monate'),
  ]
  return parts.filter(Boolean).join(' und ')
}
