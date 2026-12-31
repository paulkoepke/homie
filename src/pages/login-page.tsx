import { isAuthApiError } from '@supabase/supabase-js'
import { type FormEvent, useState } from 'react'
import { ErrorText } from '@/components/error-text'
import { InstallHint } from '@/components/install-hint'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/supabase'

function errorMessage(error: unknown) {
  if (isAuthApiError(error)) {
    if (error.code === 'invalid_credentials') return 'E-Mail oder Passwort ist falsch.'
    if (error.code === 'user_banned') return 'Dein Konto ist gesperrt.'
    if (error.status === 429) return 'Zu viele Versuche. Bitte warte kurz.'
  }
  return 'Anmeldung nicht möglich. Bitte prüfe deine Verbindung und versuche es erneut.'
}

export function LoginPage() {
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError(undefined)
    setPending(true)
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')).trim(),
      password: String(form.get('password')),
    })
    // On success the session change replaces this page.
    if (error) {
      setError(errorMessage(error))
      setPending(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <img src="/favicon.svg" alt="" className="mb-3 size-20 self-center" />
      <h1 className="mb-6 text-center text-3xl font-semibold">Homie</h1>
      <form onSubmit={handleSubmit} className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="email">E-Mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">Passwort</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        {error && <ErrorText>{error}</ErrorText>}
        <Button type="submit" disabled={pending} className="h-11 text-base">
          {pending ? 'Anmelden …' : 'Anmelden'}
        </Button>
      </form>
      <div className="mt-8">
        <InstallHint />
      </div>
    </main>
  )
}
