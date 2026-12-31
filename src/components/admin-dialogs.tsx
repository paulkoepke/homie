import { type ReactNode, useId, useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { FormDialog, TextField } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import {
  type AdminChange,
  adminErrorText,
  type AdminHousehold,
  type AdminUser,
  useAdminChanges,
  userName,
} from '@/lib/admin'
import { MIN_PASSWORD_LENGTH } from '@/lib/password'

interface NewUserDialogProps {
  households: AdminHousehold[]
  onClose: () => void
}

export function NewUserDialog({ households, onClose }: NewUserDialogProps) {
  const change = useAdminChanges()
  const [name, setName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [householdId, setHouseholdId] = useState('')

  return (
    <FormDialog
      title="Neuer Nutzer"
      disabled={!name.trim() || !email.trim() || password.length < MIN_PASSWORD_LENGTH}
      onSubmit={() =>
        change.mutateAsync([
          {
            type: 'create-user',
            name: name.trim(),
            lastName: lastName.trim(),
            email: email.trim(),
            password,
            householdId: householdId || null,
          },
        ])
      }
      onClose={onClose}
    >
      <TextField label="Vorname" autoCapitalize="words" value={name} onChange={setName} />
      <TextField
        label="Nachname"
        autoCapitalize="words"
        value={lastName}
        onChange={setLastName}
      />
      <TextField
        label="E-Mail"
        type="email"
        autoCapitalize="none"
        value={email}
        onChange={setEmail}
      />
      <TextField
        label="Startpasswort"
        autoCapitalize="none"
        hint={`Mindestens ${MIN_PASSWORD_LENGTH} Zeichen. Lässt sich danach in den Einstellungen ändern.`}
        value={password}
        onChange={setPassword}
      />
      <HouseholdSelect households={households} value={householdId} onChange={setHouseholdId} />
      {change.isError && <ErrorText>{adminErrorText(change.error)}</ErrorText>}
    </FormDialog>
  )
}

interface UserDialogProps extends NewUserDialogProps {
  user: AdminUser
}

export function UserDialog({ user, households, onClose }: UserDialogProps) {
  const change = useAdminChanges()
  const [name, setName] = useState(user.name)
  const [lastName, setLastName] = useState(user.last_name)
  const [householdId, setHouseholdId] = useState(user.household_id ?? '')
  const [locked, setLocked] = useState(user.locked)
  const [password, setPassword] = useState('')

  function save() {
    const changes: AdminChange[] = []
    if (householdId !== (user.household_id ?? '')) {
      changes.push({ type: 'assign-user', id: user.id, householdId: householdId || null })
    }
    const names = { name: name.trim(), last_name: lastName.trim() }
    const renamed = names.name !== user.name || names.last_name !== user.last_name
    if (locked !== user.locked || password || renamed) {
      changes.push({
        type: 'update-user',
        id: user.id,
        ...(locked !== user.locked && { locked }),
        ...(password && { password }),
        ...(renamed && { names }),
      })
    }
    return change.mutateAsync(changes)
  }

  return (
    <FormDialog
      title={userName(user)}
      disabled={
        // Accounts without a name can stay that way.
        (user.name !== '' && !name.trim()) ||
        (password !== '' && password.length < MIN_PASSWORD_LENGTH)
      }
      onSubmit={save}
      onClose={onClose}
      footer={
        !user.is_admin && (
          <DeleteButton
            title="Nutzer löschen?"
            description={`Das Konto „${user.email}“ wird endgültig gelöscht. Was im Haushalt eingetragen wurde, bleibt erhalten.`}
            disabled={change.isPending}
            onConfirm={() =>
              change.mutate([{ type: 'delete-user', id: user.id }], { onSuccess: onClose })
            }
          />
        )
      }
    >
      <p className="text-sm break-words text-muted-foreground">{user.email}</p>
      <TextField label="Vorname" autoCapitalize="words" value={name} onChange={setName} />
      <TextField
        label="Nachname"
        autoCapitalize="words"
        value={lastName}
        onChange={setLastName}
      />
      <HouseholdSelect households={households} value={householdId} onChange={setHouseholdId} />
      <TextField
        label="Neues Passwort"
        autoCapitalize="none"
        hint={`Leer lassen, um es nicht zu ändern. Mindestens ${MIN_PASSWORD_LENGTH} Zeichen.`}
        value={password}
        onChange={setPassword}
      />
      <LockSwitch
        locked={locked}
        disabled={user.is_admin}
        hint={
          user.is_admin
            ? 'Admins können nicht gesperrt oder gelöscht werden.'
            : 'Gesperrte Nutzer kommen nicht mehr in die App. Es wird nichts gelöscht.'
        }
        onChange={setLocked}
      />
      {change.isError && <ErrorText>{adminErrorText(change.error)}</ErrorText>}
    </FormDialog>
  )
}

interface HouseholdDialogProps {
  /** Without one, a new household is created. */
  household?: AdminHousehold
  /** The users in it. */
  members: AdminUser[]
  onClose: () => void
}

export function HouseholdDialog({ household, members, onClose }: HouseholdDialogProps) {
  const change = useAdminChanges()
  const [name, setName] = useState(household?.name ?? '')
  const [locked, setLocked] = useState(household?.locked ?? false)
  const [typedName, setTypedName] = useState('')
  const hasAdmin = members.some((user) => user.is_admin)

  return (
    <FormDialog
      title={household ? 'Haushalt bearbeiten' : 'Neuer Haushalt'}
      disabled={!name.trim()}
      onSubmit={() =>
        change.mutateAsync([
          { type: 'save-household', id: household?.id, name: name.trim(), locked },
        ])
      }
      onClose={onClose}
      footer={
        household?.locked && (
          <div className="grid gap-3 border-t pt-4">
            <TextField
              label="Haushalt löschen"
              hint={`Löscht endgültig alle Daten und Bilder des Haushalts. Die Nutzer bleiben, aber ohne Haushalt. Gib zum Bestätigen „${household.name}“ ein.`}
              value={typedName}
              onChange={setTypedName}
            />
            <Button
              type="button"
              variant="destructive"
              className="h-11"
              disabled={typedName.trim() !== household.name || change.isPending}
              onClick={() =>
                change.mutate(
                  [{ type: 'delete-household', id: household.id, name: household.name }],
                  { onSuccess: onClose },
                )
              }
            >
              Endgültig löschen
            </Button>
          </div>
        )
      }
    >
      <TextField label="Name" value={name} onChange={setName} />
      {household && (
        <LockSwitch
          locked={locked}
          disabled={hasAdmin}
          hint={
            hasAdmin
              ? 'Der Haushalt eines Admins kann nicht gesperrt oder gelöscht werden.'
              : 'Dann kommt niemand mehr an die Daten, sie bleiben aber erhalten. Löschen geht erst, wenn der Haushalt gesperrt ist.'
          }
          onChange={setLocked}
        />
      )}
      {change.isError && <ErrorText>{adminErrorText(change.error)}</ErrorText>}
    </FormDialog>
  )
}

interface HouseholdSelectProps {
  households: AdminHousehold[]
  value: string
  onChange: (id: string) => void
}

function HouseholdSelect({ households, value, onChange }: HouseholdSelectProps) {
  const id = useId()
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Haushalt</Label>
      <NativeSelect
        id={id}
        className="w-full"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <NativeSelectOption value="">Kein Haushalt</NativeSelectOption>
        {households.map((household) => (
          <NativeSelectOption key={household.id} value={household.id}>
            {household.name}
            {household.locked && ' (gesperrt)'}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}

interface LockSwitchProps {
  locked: boolean
  disabled: boolean
  hint: ReactNode
  onChange: (locked: boolean) => void
}

function LockSwitch({ locked, disabled, hint, onChange }: LockSwitchProps) {
  const id = useId()
  return (
    <div>
      <div className="flex min-h-11 items-center justify-between gap-4">
        <Label htmlFor={id}>Gesperrt</Label>
        <Switch
          id={id}
          aria-describedby={`${id}-hint`}
          checked={locked}
          disabled={disabled}
          onCheckedChange={onChange}
        />
      </div>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {hint}
      </p>
    </div>
  )
}
