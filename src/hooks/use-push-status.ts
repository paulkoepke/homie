import { useCallback, useEffect, useState } from 'react'
import { getPushStatus, type PushStatus } from '@/lib/push'

/** Whether this device gets notifications. Undefined until the browser has answered. */
export function usePushStatus() {
  const [status, setStatus] = useState<PushStatus>()
  const refresh = useCallback(() => getPushStatus().then(setStatus), [])

  useEffect(() => {
    void refresh()
    // The permission can be changed in the settings of the phone.
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [refresh])

  return { status, refresh }
}
