import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useId, useState } from 'react'
import { Link } from 'react-router'
import { ErrorText } from '@/components/error-text'
import { Facts, FactSection } from '@/components/fact-section'
import { DateField, FormDialog } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useHealthReminders } from '@/hooks/use-health-reminders'
import { useToday } from '@/hooks/use-today'
import { formatLongDate } from '@/lib/dates'
import type { HealthChange, HealthPerson } from '@/lib/health'
import { type ChecksFor, checksForLabels } from '@/lib/health-checks'
import { healthQuery, useChangeHealth } from '@/lib/health-data'
import { CHANGE_ERROR } from '@/lib/messages'

/** What the recommendations depend on, in the profile. */
export function HealthPersonSection() {
  const profile = useQuery(healthQuery).data?.profile
  const change = useChangeHealth()
  const [editing, setEditing] = useState(false)
  useHealthReminders()

  if (!profile) return null
  return (
    <FactSection
      title="Vorsorge und Impfpass"
      action={
        <Button variant="ghost" className="h-10" onClick={() => setEditing(true)}>
          Ändern
        </Button>
      }
    >
      <Facts
        facts={[
          ['Geburtsdatum', profile.birthday && formatLongDate(profile.birthday)],
          ['Untersuchungen für', profile.checks_for && checksForLabels[profile.checks_for as ChecksFor]],
        ]}
      />
      <p className="px-4 py-3 text-sm text-muted-foreground">
        Für deine Empfehlungen in <Link to="/health-checks" className="underline">Vorsorge</Link> und{' '}
        <Link to="/vaccinations" className="underline">Impfpass</Link>. Nur du siehst diese Angaben.
      </p>
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {editing && (
        <PersonDialog person={profile} onChange={change.mutate} onClose={() => setEditing(false)} />
      )}
    </FactSection>
  )
}

interface PersonDialogProps {
  person: HealthPerson
  onChange: (change: HealthChange) => void
  onClose: () => void
}

function PersonDialog({ person, onChange, onClose }: PersonDialogProps) {
  const id = useId()
  const today = useToday()
  const [birthday, setBirthday] = useState(person.birthday ?? '')
  const [checksFor, setChecksFor] = useState(person.checks_for ?? '')

  return (
    <FormDialog
      title="Angaben für Vorsorge und Impfpass"
      disabled={birthday > today || (birthday !== '' && birthday < '1900-01-01')}
      onSubmit={() =>
        onChange({
          type: 'save-person',
          person: { birthday: birthday || null, checks_for: checksFor || null },
        })
      }
      onClose={onClose}
    >
      <DateField
        label="Geburtsdatum"
        min="1900-01-01"
        max={today}
        value={birthday}
        onChange={setBirthday}
      />
      <div className="grid gap-2">
        <Label htmlFor={id}>Untersuchungen für</Label>
        <NativeSelect
          id={id}
          className="w-full"
          value={checksFor}
          onChange={(event) => setChecksFor(event.target.value)}
        >
          <NativeSelectOption value="">Keine Angabe</NativeSelectOption>
          {Object.entries(checksForLabels).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
    </FormDialog>
  )
}

/** Shown while the profile is not filled in. */
export function HealthPersonHint({ children }: { children: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-4 rounded-xl border border-dashed px-4 py-6 text-center">
      <p className="text-muted-foreground">{children}</p>
      <Button asChild className="h-11 text-base">
        <Link to="/profile">Zum Profil</Link>
      </Button>
    </div>
  )
}
