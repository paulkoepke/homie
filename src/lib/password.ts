import { supabase } from '@/lib/supabase'

export const MIN_PASSWORD_LENGTH = 8

/** Checks the current password first, so that an unlocked phone is not enough to take over an account. */
export async function changePassword(current: string, password: string): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const { error: wrong } = await supabase.auth.signInWithPassword({
    email: data.session?.user.email ?? '',
    password: current,
  })
  if (wrong) throw wrong
  const { error } = await supabase.auth.updateUser({ password, current_password: current })
  if (error) throw error
}
