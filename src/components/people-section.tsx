import { useQuery } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { FormDialog, TextField } from '@/components/form-dialog'
import { colorClasses, colorLabels } from '@/components/person-colors'
import { ColorDot } from '@/components/person-tag'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { CHANGE_ERROR } from '@/lib/messages'
import { newRow } from '@/lib/new-row'
import { cn } from '@/lib/utils'
import {
  type PersonColor,
  personColors,
  type VacationChange,
  type VacationPerson,
} from '@/lib/vacation'
import { useChangeVacations, vacationsQuery } from '@/lib/vacations'

/** The people of the household with their colors, for appointments and vacations. */
export function PeopleSection() {
  const people = useQuery(vacationsQuery)
  const change = useChangeVacations()
  const [openId, setOpenId] = useState<string>()
  const openPerson = people.data?.find(({ id }) => id === openId)

  if (!people.data) return <QueryStatus queries={[people]} />
  return (
    <div>
      <FactSection
        title="Personen"
        action={
          <Button variant="ghost" className="h-10" onClick={() => setOpenId('new')}>
            Hinzufügen
          </Button>
        }
      >
        {people.data.length === 0 ? (
          <p className="px-4 py-3 text-muted-foreground">Noch niemand eingetragen.</p>
        ) : (
          <ul className="divide-y">
            {people.data.map(({ id, name, color }) => (
              <li key={id}>
                <button
                  type="button"
                  className="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left"
                  onClick={() => setOpenId(id)}
                >
                  <ColorDot color={color} />
                  <span className="min-w-0 flex-1 break-words">{name}</span>
                  <Pencil aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </FactSection>
      <p className="mt-2 text-sm text-muted-foreground">
        Die Farben gelten bei Terminen, beim Urlaub und in der Woche, für alle im Haushalt.
      </p>
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {(openId === 'new' || openPerson) && (
        <PersonDialog
          key={openId}
          person={openPerson}
          people={people.data}
          onChange={change.mutate}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </div>
  )
}

interface PersonDialogProps {
  /** Leave out to add someone. */
  person?: VacationPerson
  people: VacationPerson[]
  onChange: (change: VacationChange) => void
  onClose: () => void
}

function PersonDialog({ person, people, onChange, onClose }: PersonDialogProps) {
  const [name, setName] = useState(person?.name ?? '')
  const [color, setColor] = useState<PersonColor>(
    person?.color ??
      personColors.find((color) => people.every((other) => other.color !== color)) ??
      personColors[0],
  )

  function save() {
    const { id, created_at } = person ?? newRow()
    onChange({ type: 'save-person', person: { id, created_at, name: name.trim(), color } })
  }

  return (
    <FormDialog
      title={person ? 'Person bearbeiten' : 'Neue Person'}
      disabled={!name.trim()}
      onSubmit={save}
      onClose={onClose}
      footer={
        person && (
          <DeleteButton
            title={`${person.name} löschen?`}
            description="Alle eingetragenen Urlaube der Person werden mit gelöscht. Ihre Termine bleiben, aber ohne Farbe."
            onConfirm={() => {
              onChange({ type: 'delete-person', id: person.id })
              onClose()
            }}
          />
        )
      }
    >
      <TextField label="Name" autoCapitalize="words" value={name} onChange={setName} />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Farbe</legend>
        <div className="grid grid-cols-8 gap-1">
          {personColors.map((value) => (
            <label key={value} className="relative flex h-11 items-center justify-center">
              <input
                type="radio"
                name="color"
                className="peer sr-only"
                aria-label={colorLabels[value]}
                checked={color === value}
                onChange={() => setColor(value)}
              />
              <span
                className={cn(
                  'size-7 rounded-full ring-offset-2 ring-offset-background peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2',
                  colorClasses[value],
                )}
              />
            </label>
          ))}
        </div>
      </fieldset>
    </FormDialog>
  )
}
