import { useEffect, useState } from 'react'

/** The current time, updated at every full second or only every minute. */
export function useNow(everySecond: boolean): Date {
  const [now, setNow] = useState(() => new Date())
  const step = everySecond ? 1000 : 60_000

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const update = () => {
      clearTimeout(timer)
      setNow(new Date())
      // Up to the next full step, an interval would drift and skip a second now and then.
      timer = setTimeout(update, step - (Date.now() % step))
    }
    timer = setTimeout(update, step - (Date.now() % step))
    // Timers stand still while the phone sleeps.
    document.addEventListener('visibilitychange', update)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [step])

  return now
}
