import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'

/** Tells the database every minute that the app is open, for the list of users of the admins. */
export function useReportOnline() {
  useEffect(() => {
    const report = async () => {
      // Without a connection it fails, which is right: the user is not online then.
      if (document.visibilityState === 'visible') await supabase.rpc('report_online')
    }
    void report()
    const timer = setInterval(report, 60_000)
    document.addEventListener('visibilitychange', report)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', report)
    }
  }, [])
}
