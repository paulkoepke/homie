import { useSyncExternalStore } from 'react'
import { toDateString } from '@/lib/dates'

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000)
  document.addEventListener('visibilitychange', onChange)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onChange)
  }
}

function currentHour(): string {
  const now = new Date()
  return `${toDateString(now)}T${String(now.getHours()).padStart(2, '0')}`
}

/** The current hour as "2027-01-04T15", also while the app stays open. */
export const useHour = () => useSyncExternalStore(subscribe, currentHour)
