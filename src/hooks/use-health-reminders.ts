import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useToday } from '@/hooks/use-today'
import type { HealthReminders } from '@/lib/health'
import { checkReminders, type ChecksFor, groupChecks } from '@/lib/health-checks'
import { healthQuery, useChangeHealth } from '@/lib/health-data'
import { vaccineReminders, vaccineStatuses } from '@/lib/vaccines'

/** In the order of the keys, to compare them. */
const toText = ({ check_dates, vaccine_dates, vaccine_names }: HealthReminders) =>
  JSON.stringify([check_dates, vaccine_dates, vaccine_names])

/**
 * Tells the database when to send reminders. The rules are only in the app, so it has to
 * calculate the days again after every change and when the recommendations were updated.
 */
export function useHealthReminders() {
  const health = useQuery(healthQuery).data
  const { mutate } = useChangeHealth()
  const today = useToday()
  // Without this, a change that the database rejects would be sent again and again.
  const sent = useRef<string>(undefined)

  useEffect(() => {
    if (!health?.profile.birthday) return
    const { profile, checks, vaccinations, settings } = health
    const { birthday, checks_for } = profile
    if (!birthday) return
    const vaccines = vaccineReminders(
      vaccineStatuses(birthday, vaccinations, settings, today),
      today,
    )
    const reminders = {
      check_dates: checks_for
        ? checkReminders(groupChecks(birthday, checks_for as ChecksFor, checks, today), today)
        : [],
      vaccine_dates: vaccines.map(({ date }) => date),
      vaccine_names: vaccines.map(({ name }) => name),
    }
    const text = toText(reminders)
    if (text === toText(profile) || text === sent.current) return
    sent.current = text
    mutate({ type: 'save-reminders', reminders })
  }, [health, mutate, today])
}
