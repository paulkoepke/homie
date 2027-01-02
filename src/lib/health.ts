import type { CheckRecord } from '@/lib/health-checks'
import type { Row } from '@/lib/row'
import type { Vaccination, VaccineSetting } from '@/lib/vaccines'

export type HealthProfile = Omit<Row<'health_profiles'>, 'user_id'>
export type HealthPerson = Pick<HealthProfile, 'birthday' | 'checks_for'>
export type HealthReminders = Pick<HealthProfile, 'check_dates' | 'vaccine_dates' | 'vaccine_names'>

/** Everything about the health of the signed-in person. Nobody else can see it. */
export interface Health {
  profile: HealthProfile
  checks: CheckRecord[]
  vaccinations: Vaccination[]
  settings: VaccineSetting[]
}

export const emptyProfile: HealthProfile = {
  birthday: null,
  checks_for: null,
  check_dates: [],
  vaccine_dates: [],
  vaccine_names: [],
}

export type HealthChange =
  | { type: 'save-person'; person: HealthPerson }
  | { type: 'save-reminders'; reminders: HealthReminders }
  | { type: 'save-check'; check: CheckRecord }
  | { type: 'save-vaccination'; vaccination: Vaccination }
  | { type: 'delete-vaccination'; id: string }
  | { type: 'save-setting'; setting: VaccineSetting }

/** Applying a change twice gives the same result as applying it once. */
export function applyHealthChange(health: Health, change: HealthChange): Health {
  switch (change.type) {
    case 'save-person':
      return { ...health, profile: { ...health.profile, ...change.person } }
    case 'save-reminders':
      return { ...health, profile: { ...health.profile, ...change.reminders } }
    case 'save-check': {
      const others = health.checks.filter(({ check_id }) => check_id !== change.check.check_id)
      return { ...health, checks: [...others, change.check] }
    }
    case 'save-vaccination': {
      const others = health.vaccinations.filter(({ id }) => id !== change.vaccination.id)
      return { ...health, vaccinations: [...others, change.vaccination] }
    }
    case 'delete-vaccination':
      return { ...health, vaccinations: health.vaccinations.filter(({ id }) => id !== change.id) }
    case 'save-setting': {
      const others = health.settings.filter(({ disease }) => disease !== change.setting.disease)
      return { ...health, settings: [...others, change.setting] }
    }
  }
}
