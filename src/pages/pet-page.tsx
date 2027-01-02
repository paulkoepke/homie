import { useQuery } from '@tanstack/react-query'
import { PawPrint, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ContactFacts } from '@/components/contact-facts'
import { ErrorText } from '@/components/error-text'
import { Fact, Facts, FactSection } from '@/components/fact-section'
import { NextAppointment } from '@/components/next-appointment'
import { PageHeader } from '@/components/page-header'
import { PetDialog, TreatmentDialog, WeightDialog } from '@/components/pet-dialogs'
import { PetVaccinationSection } from '@/components/pet-vaccination-section'
import { QueryStatus } from '@/components/query-status'
import { StoredImage } from '@/components/stored-image'
import { Button } from '@/components/ui/button'
import { useToday } from '@/hooks/use-today'
import { fullName } from '@/lib/contact'
import { contactsQuery } from '@/lib/contacts'
import { pawPrints } from '@/lib/effects'
import { formatLongDate, latestFirst } from '@/lib/dates'
import { CHANGE_ERROR } from '@/lib/messages'
import {
  formatAge,
  formatChipNumber,
  formatDue,
  type PetTreatment,
  type PetWeight,
  sortTreatments,
  speciesLabels,
} from '@/lib/pet'
import { petsQuery, useChangePets, useSavePetPhoto } from '@/lib/pets'
import { formatAmount } from '@/lib/units'
import { cn } from '@/lib/utils'

export function PetPage() {
  const pets = useQuery(petsQuery)
  const change = useChangePets()
  const photo = useSavePetPhoto()
  const today = useToday()
  const [dialog, setDialog] = useState<'pet' | 'weight' | 'new-treatment' | PetTreatment>()
  const pet = pets.data?.at(0)
  const contacts = useQuery(contactsQuery)
  const vet = contacts.data?.find(({ id }) => id === pet?.vet_id)
  const treatments = sortTreatments(pet?.pet_treatments ?? [])
  const [weight, ...earlierWeights] = latestFirst(pet?.pet_weights ?? [])

  const dialogProps = { today, onChange: change.mutate, onClose: () => setDialog(undefined) }
  const deleteWeight = (id: string) => change.mutate({ type: 'delete-weight', id })

  return (
    <>
      <PageHeader title="Haustier" />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {photo.isError && (
        <ErrorText>Das Foto konnte nicht gespeichert werden. Bist du online?</ErrorText>
      )}
      {photo.isPending && (
        <p role="status" className="mb-3 text-sm text-muted-foreground">
          Foto wird gespeichert …
        </p>
      )}
      {!pets.data ? (
        <QueryStatus queries={[pets]} />
      ) : pet ? (
        <div className="grid gap-6">
          {pet.image_path && (
            <button type="button" aria-label={`${pet.name} streicheln`} onClick={pawPrints}>
              <StoredImage
                icon={PawPrint}
                path={pet.image_path}
                position={pet.image_position}
                className="aspect-3/2 w-full rounded-xl"
              />
            </button>
          )}
          <FactSection
            title={pet.species ? speciesLabels[pet.species] : 'Tier'}
            action={
              <Button variant="ghost" className="h-10" onClick={() => setDialog('pet')}>
                Ändern
              </Button>
            }
          >
            <Fact
              value={pet.name}
              detail={
                pet.birthday
                  ? `${formatAge(pet.birthday, today)}, geboren am ${formatLongDate(pet.birthday)}`
                  : 'Geburtstag noch nicht eingetragen'
              }
            />
            <Facts
              facts={[
                ['Chipnummer', formatChipNumber(pet.chip_number ?? '')],
                ['Chip eingesetzt am', pet.chip_date && formatLongDate(pet.chip_date)],
                ['Stelle des Chips', pet.chip_location],
                ['EU-Heimtierausweis', pet.passport_number],
              ]}
            />
          </FactSection>
          <FactSection
            title="Gewicht"
            action={
              <Button variant="ghost" className="h-10" onClick={() => setDialog('weight')}>
                <Plus aria-hidden />
                Eintragen
              </Button>
            }
          >
            {weight ? (
              <>
                <WeightRow weight={weight} isLatest onDelete={() => deleteWeight(weight.id)} />
                {earlierWeights.length > 0 && (
                  <details className="border-t">
                    <summary className="min-h-11 cursor-pointer px-4 py-2.5 text-sm text-muted-foreground">
                      Frühere Werte ({earlierWeights.length})
                    </summary>
                    <ul className="divide-y border-t">
                      {earlierWeights.map((weight) => (
                        <li key={weight.id}>
                          <WeightRow weight={weight} onDelete={() => deleteWeight(weight.id)} />
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            ) : (
              <Fact />
            )}
          </FactSection>
          <PetVaccinationSection pet={pet} today={today} onChange={change.mutate} />
          <FactSection
            title="Behandlungen"
            action={
              <Button variant="ghost" className="h-10" onClick={() => setDialog('new-treatment')}>
                <Plus aria-hidden />
                Eintragen
              </Button>
            }
          >
            {treatments.length > 0 ? (
              <ul className="divide-y">
                {treatments.map((treatment) => (
                  <li key={treatment.id}>
                    <TreatmentRow
                      treatment={treatment}
                      today={today}
                      onOpen={() => setDialog(treatment)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <Fact />
            )}
          </FactSection>
          {vet && (
            <FactSection title="Tierarztpraxis">
              <Link
                to={`/contacts/${vet.id}`}
                className="block px-4 pt-3 font-heading text-xl font-medium break-words"
              >
                {fullName(vet)}
              </Link>
              <ContactFacts contact={vet} today={today} />
            </FactSection>
          )}
          <NextAppointment title="Nächster Tierarzttermin" category="vet" today={today} />
        </div>
      ) : (
        <>
          <p className="py-6 text-center text-muted-foreground">Noch kein Haustier eingetragen.</p>
          <Button className="h-11 w-full" onClick={() => setDialog('pet')}>
            <Plus aria-hidden />
            Haustier eintragen
          </Button>
        </>
      )}
      {dialog === 'pet' && (
        <PetDialog
          pet={pet}
          onChangePhoto={(id, image) =>
            photo.mutate({ id, image, oldPath: pet?.image_path ?? null })
          }
          {...dialogProps}
        />
      )}
      {dialog === 'weight' && pet && <WeightDialog pet={pet} {...dialogProps} />}
      {dialog === 'new-treatment' && pet && <TreatmentDialog pet={pet} {...dialogProps} />}
      {typeof dialog === 'object' && pet && (
        <TreatmentDialog pet={pet} treatment={dialog} {...dialogProps} />
      )}
    </>
  )
}

interface TreatmentRowProps {
  treatment: PetTreatment
  today: string
  onOpen: () => void
}

function TreatmentRow({ treatment, today, onOpen }: TreatmentRowProps) {
  const { name, last_date, due_date } = treatment
  return (
    <button type="button" className="w-full px-4 py-3 text-left" onClick={onOpen}>
      <span className="block font-medium break-words">{name}</span>
      {due_date && (
        <span className={cn('block text-sm', due_date <= today && 'text-destructive')}>
          {formatDue(due_date, today)}
        </span>
      )}
      {last_date && (
        <span className="block text-sm text-muted-foreground">
          Zuletzt am {formatLongDate(last_date)}
        </span>
      )}
    </button>
  )
}

interface WeightRowProps {
  weight: PetWeight
  isLatest?: boolean
  onDelete: () => void
}

function WeightRow({ weight, isLatest, onDelete }: WeightRowProps) {
  const value = `${formatAmount(weight.kilograms)} kg`
  const date = formatLongDate(weight.date)
  return (
    <div className="flex items-center pr-1">
      {isLatest ? (
        <Fact value={value} detail={`Gewogen am ${date}`} />
      ) : (
        <p className="flex flex-1 justify-between px-4 py-2">
          {value}
          <span className="text-sm text-muted-foreground">{date}</span>
        </p>
      )}
      <Button
        variant="ghost"
        aria-label={`${value} vom ${date} löschen`}
        className="size-11 text-muted-foreground"
        onClick={onDelete}
      >
        <Trash2 aria-hidden />
      </Button>
    </div>
  )
}
