import { isAuthApiError } from '@supabase/supabase-js'
import { useState } from 'react'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { FormDialog, TextField } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { CONNECTION_ERROR } from '@/lib/messages'
import { changePassword, MIN_PASSWORD_LENGTH } from '@/lib/password'

function errorMessage(error: unknown) {
  if (isAuthApiError(error)) {
    if (error.code === 'invalid_credentials') return 'Das aktuelle Passwort ist falsch.'
    if (error.code === 'same_password') return 'Das ist schon dein Passwort.'
    if (error.code === 'weak_password') return 'Dieses Passwort ist zu schwach. Nimm ein längeres.'
    if (error.status === 429) return 'Zu viele Versuche. Bitte warte kurz.'
  }
  return CONNECTION_ERROR
}

export function PasswordSection() {
  const [open, setOpen] = useState(false)
  const [changed, setChanged] = useState(false)

  return (
    <FactSection
      title="Passwort"
      action={
        <Button variant="ghost" className="h-10" onClick={() => setOpen(true)}>
          Ändern
        </Button>
      }
    >
      <p role="status" className="px-4 py-3 text-sm text-muted-foreground">
        {changed ? 'Dein Passwort wurde geändert.' : 'Damit meldest du dich in der App an.'}
      </p>
      {open && <PasswordDialog onChanged={() => setChanged(true)} onClose={() => setOpen(false)} />}
    </FactSection>
  )
}

function PasswordDialog({ onChanged, onClose }: { onChanged: () => void; onClose: () => void }) {
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [repeated, setRepeated] = useState('')
  const [error, setError] = useState<string>()

  async function save() {
    setError(undefined)
    try {
      await changePassword(current, password)
      onChanged()
    } catch (error) {
      setError(errorMessage(error))
      throw error
    }
  }

  return (
    <FormDialog
      title="Passwort ändern"
      disabled={!current || password.length < MIN_PASSWORD_LENGTH || password !== repeated}
      onSubmit={save}
      onClose={onClose}
    >
      <TextField
        label="Aktuelles Passwort"
        type="password"
        autoComplete="current-password"
        value={current}
        onChange={setCurrent}
      />
      <TextField
        label="Neues Passwort"
        type="password"
        autoComplete="new-password"
        hint={`Mindestens ${MIN_PASSWORD_LENGTH} Zeichen.`}
        value={password}
        onChange={setPassword}
      />
      <TextField
        label="Neues Passwort wiederholen"
        type="password"
        autoComplete="new-password"
        value={repeated}
        onChange={setRepeated}
      />
      {repeated && password !== repeated && (
        <ErrorText>Die beiden neuen Passwörter sind verschieden.</ErrorText>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </FormDialog>
  )
}
