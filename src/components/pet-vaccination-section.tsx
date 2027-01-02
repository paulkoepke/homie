import { CircleAlert, Plus, ShieldCheck, Syringe } from 'lucide-react'
import { useState } from 'react'
import { Fact, FactSection } from '@/components/fact-section'
import { HealthRow } from '@/components/health-row'
import { PetVaccinationDialog } from '@/components/pet-vaccination-dialog'
import { Button } from '@/components/ui/button'
import { formatLongDate } from '@/lib/dates'
import type { Pet, PetChange } from '@/lib/pet'
import {
  petDiseaseName,
  type PetVaccination,
  petVaccineStatuses,
  shotsByDay,
} from '@/lib/pet-vaccines'

interface PetVaccinationSectionProps {
  pet: Pet
  today: string
  onChange: (change: PetChange) => void
}

type Form = { key: number; initial?: Partial<PetVaccination> }

/** The vaccination card of a pet: what is valid how long, and every entry. */
export function PetVaccinationSection({ pet, today, onChange }: PetVaccinationSectionProps) {
  const [form, setForm] = useState<Form>()
  const [openId, setOpenId] = useState<string>()
  const shots = pet.pet_vaccinations ?? []
  const statuses = petVaccineStatuses(shots, today)
  const days = shotsByDay(shots)
  const openShot = shots.find(({ id }) => id === openId)

  return (
    <FactSection
      title="Impfpass"
      action={
        <Button
          variant="ghost"
          className="h-10"
          onClick={() => setForm({ key: 0, initial: { practice: days[0]?.shots[0].practice } })}
        >
          <Plus aria-hidden />
          Eintragen
        </Button>
      }
    >
      {shots.length === 0 ? (
        <Fact />
      ) : (
        <>
          <ul className="divide-y">
            {statuses.map(({ disease, last, validUntil, isExpired }) => (
              <li key={disease}>
                <HealthRow
                  icon={isExpired ? CircleAlert : ShieldCheck}
                  title={petDiseaseName(disease)}
                  highlighted={isExpired}
                  details={[
                    validUntil &&
                      `${isExpired ? 'Abgelaufen am' : 'Gültig bis'} ${formatLongDate(validUntil)}`,
                    last.valid_from &&
                      last.valid_from > today &&
                      `Erst gültig ab ${formatLongDate(last.valid_from)}`,
                    `Zuletzt am ${formatLongDate(last.date)}`,
                  ]}
                  onOpen={() => setOpenId(last.id)}
                />
              </li>
            ))}
          </ul>
          <details className="border-t">
            <summary className="min-h-11 cursor-pointer px-4 py-2.5 text-sm text-muted-foreground">
              Alle Einträge ({shots.length})
            </summary>
            {days.map(({ date, shots }) => (
              <section key={date} className="border-t">
                <h3 className="px-4 pt-3 text-sm font-bold text-muted-foreground">
                  {formatLongDate(date)}
                </h3>
                <ul className="divide-y">
                  {shots.map((shot) => (
                    <li key={shot.id}>
                      <HealthRow
                        icon={Syringe}
                        title={shot.vaccine || shot.diseases.map(petDiseaseName).join(', ')}
                        details={[
                          shot.vaccine && shot.diseases.map(petDiseaseName).join(', '),
                          shot.valid_from && `Gültig ab ${formatLongDate(shot.valid_from)}`,
                          shot.valid_until && `Gültig bis ${formatLongDate(shot.valid_until)}`,
                          [shot.batch && `Charge ${shot.batch}`, shot.practice]
                            .filter(Boolean)
                            .join(', '),
                        ]}
                        onOpen={() => setOpenId(shot.id)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </details>
        </>
      )}
      {form && (
        <PetVaccinationDialog
          key={form.key}
          pet={pet}
          initial={form.initial}
          today={today}
          onChange={onChange}
          onAddNext={(initial) => setForm({ key: form.key + 1, initial })}
          onClose={() => setForm(undefined)}
        />
      )}
      {openShot && (
        <PetVaccinationDialog
          key={openShot.id}
          pet={pet}
          vaccination={openShot}
          today={today}
          onChange={onChange}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </FactSection>
  )
}
