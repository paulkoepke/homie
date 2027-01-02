import { queryOptions, useMutation } from '@tanstack/react-query'
import { applyHealthChange, emptyProfile, type Health, type HealthChange } from '@/lib/health'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { storedUserId, supabase } from '@/lib/supabase'

export const HEALTH_KEY = ['health']

/** The database only returns the rows of the signed-in person. */
export const healthQuery = queryOptions({
  queryKey: HEALTH_KEY,
  queryFn: async (): Promise<Health> => {
    const [profile, checks, vaccinations, settings] = await Promise.all([
      supabase
        .from('health_profiles')
        .select('birthday, checks_for, check_dates, vaccine_dates, vaccine_names')
        .maybeSingle()
        .throwOnError(),
      supabase
        .from('health_checks')
        .select('check_id, last_date, interval_months, hidden')
        .throwOnError(),
      supabase
        .from('vaccinations')
        .select('id, date, diseases, vaccine, batch, practice, next_date, created_at')
        .throwOnError(),
      supabase.from('vaccine_settings').select('disease, complete, hidden').throwOnError(),
    ])
    const health = {
      profile: profile.data ?? emptyProfile,
      checks: checks.data,
      vaccinations: vaccinations.data,
      settings: settings.data,
    }
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<HealthChange>(HEALTH_KEY).reduce(applyHealthChange, health)
  },
})

async function sendChange(change: HealthChange): Promise<void> {
  switch (change.type) {
    case 'save-person':
      await supabase
        .from('health_profiles')
        .upsert(change.person, { onConflict: 'user_id' })
        .throwOnError()
      break
    case 'save-reminders':
      await supabase
        .from('health_profiles')
        .update(change.reminders)
        .eq('user_id', storedUserId() ?? '')
        .throwOnError()
      break
    case 'save-check':
      await supabase
        .from('health_checks')
        .upsert(change.check, { onConflict: 'user_id,check_id' })
        .throwOnError()
      break
    case 'save-vaccination':
      await supabase.from('vaccinations').upsert(change.vaccination).throwOnError()
      break
    case 'delete-vaccination':
      await supabase.from('vaccinations').delete().eq('id', change.id).throwOnError()
      break
    case 'save-setting':
      await supabase
        .from('vaccine_settings')
        .upsert(change.setting, { onConflict: 'user_id,disease' })
        .throwOnError()
      break
  }
}

registerOfflineChanges({ key: HEALTH_KEY, applyChange: applyHealthChange, sendChange })

/** Changes the own health data. Shows at once and is sent when there is a connection. */
export function useChangeHealth() {
  return useMutation<void, Error, HealthChange>({ mutationKey: HEALTH_KEY })
}
