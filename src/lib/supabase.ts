import { createClient, type User } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'
import type { TabSettings } from '@/lib/tabs'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !publishableKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY, see .env.example')
}

// The default name used by supabase-js, spelled out because it is read below.
const storageKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`

export const supabase = createClient<Database>(url, publishableKey, { auth: { storageKey } })

/**
 * Whether this device has signed in before. Works offline, where an expired
 * session cannot be renewed and supabase-js reports none.
 */
export const hasStoredSession = () => localStorage.getItem(storageKey) !== null

export interface UserMetadata {
  /** First name, also shown in the chat. */
  name?: string
  last_name?: string
  /** The photo in the profile. */
  image_path?: string | null
  image_position?: number
  tabs?: TabSettings
}

/** The signed-in user as of the last contact with the server. Works offline. */
export const storedUser = (): User | undefined =>
  JSON.parse(localStorage.getItem(storageKey) ?? 'null')?.user

/** Works offline. */
export const storedUserId = (): string | undefined => storedUser()?.id

/** What is stored about the signed-in user besides the email address. Works offline. */
export function storedUserMetadata(): UserMetadata | undefined {
  return storedUser()?.user_metadata
}
