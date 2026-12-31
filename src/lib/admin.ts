import { queryOptions, useMutation } from '@tanstack/react-query'
import type { AdminRequest } from '@/lib/admin-request'
import { addDays, formatDate, toDateString } from '@/lib/dates'
import { queryClient } from '@/lib/query-client'
import { supabase } from '@/lib/supabase'

// Not "admin": devices may still have users without a last name stored under it.
const ADMIN_KEY = 'accounts'

export interface AdminUser {
  id: string
  email: string
  /** First name. */
  name: string
  last_name: string
  household_id: string | null
  locked: boolean
  is_admin: boolean
  /** Has the app open right now. */
  online: boolean
  last_seen_at: string | null
}

/** First and last name, otherwise the email address. */
export const userName = ({ name, last_name, email }: AdminUser) =>
  `${name} ${last_name}`.trim() || email

/** "zuletzt heute, 14:32", with the date if it was before yesterday. */
export function lastSeenText(lastSeenAt: string | null, now = new Date()): string {
  if (!lastSeenAt) return 'noch nie online'
  const seen = new Date(lastSeenAt)
  const date = toDateString(seen)
  const today = toDateString(now)
  const time = seen.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
  if (date === today) return `zuletzt heute, ${time}`
  if (date === addDays(today, -1)) return `zuletzt gestern, ${time}`
  const day = formatDate(date, { day: '2-digit', month: '2-digit', year: 'numeric' })
  return `zuletzt ${day}, ${time}`
}

export interface AdminHousehold {
  id: string
  name: string
  locked: boolean
}

export const adminQuery = queryOptions({
  queryKey: [ADMIN_KEY],
  queryFn: async (): Promise<{ users: AdminUser[]; households: AdminHousehold[] }> => {
    const [users, households] = await Promise.all([
      supabase.rpc('admin_users').throwOnError(),
      supabase.rpc('admin_households').throwOnError(),
    ])
    return { users: users.data, households: households.data }
  },
  // Who is online changes without anything else happening.
  refetchInterval: 30_000,
})

/** Goes to the server function, because accounts can only be changed with the secret key. */
async function send(request: AdminRequest): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const response = await fetch('/api/admin', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.session?.access_token}`,
    },
    body: JSON.stringify(request),
  })
  if (response.ok) return
  const { error } = await response.json().catch(() => ({}))
  throw new Error(error)
}

export type AdminChange =
  | AdminRequest
  | { type: 'assign-user'; id: string; householdId: string | null }
  | { type: 'save-household'; id?: string; name: string; locked: boolean }

async function sendChange(change: AdminChange): Promise<void> {
  switch (change.type) {
    case 'assign-user':
      await supabase
        .rpc('admin_assign_user', {
          p_user_id: change.id,
          p_household_id: change.householdId ?? undefined,
        })
        .throwOnError()
      break
    case 'save-household':
      await supabase
        .rpc('admin_save_household', {
          p_id: change.id,
          p_name: change.name,
          p_locked: change.locked,
        })
        .throwOnError()
      break
    default:
      await send(change)
  }
}

/** Needs a connection. Several changes are made one after the other, up to the first that fails. */
export function useAdminChanges() {
  return useMutation({
    mutationFn: async (changes: AdminChange[]) => {
      for (const change of changes) await sendChange(change)
    },
    // Also after an error, some of the changes may have worked. Admins can move themselves as well.
    onSettled: () => queryClient.invalidateQueries(),
  })
}

const errorTexts: Record<string, string> = {
  email_exists: 'Mit dieser E-Mail gibt es schon ein Konto.',
  email_address_invalid: 'Diese E-Mail-Adresse ist ungültig.',
  validation_failed: 'Diese E-Mail-Adresse ist ungültig.',
  weak_password: 'Dieses Passwort ist zu schwach. Nimm ein längeres.',
  is_admin: 'Admins können nicht gesperrt oder gelöscht werden.',
  missing_keys: 'Auf dem Server fehlt ein Schlüssel.',
}

export const adminErrorText = (error: Error) =>
  errorTexts[error.message] ??
  'Das hat nicht geklappt. Bitte prüfe deine Verbindung und versuche es erneut.'
