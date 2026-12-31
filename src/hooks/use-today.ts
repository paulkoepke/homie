import { useSyncExternalStore } from 'react'
import { toDateString } from '@/lib/dates'

function subscribe(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

/** The current day, also when the app is reopened after midnight. */
export const useToday = () => useSyncExternalStore(subscribe, () => toDateString(new Date()))
