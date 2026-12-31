import { useEffect, useRef } from 'react'
import { type CountdownEntry, hasJustPassed } from '@/lib/countdown'
import { toDateString } from '@/lib/dates'
import { celebrateOnce, confetti } from '@/lib/effects'

/** Confetti when a countdown reaches zero on the screen, or on its day if it has no time. */
export function useCountdownConfetti(down: CountdownEntry[], now: Date) {
  const previous = useRef<CountdownEntry[]>([])

  useEffect(() => {
    // The ones from before, because by now they are over or count to their next time.
    if (previous.current.some((entry) => hasJustPassed(entry, now))) confetti()
    previous.current = down

    const today = toDateString(now)
    for (const { countdown, date, time } of down) {
      if (!time && date === today) celebrateOnce(countdown.id, today)
    }
  }, [down, now])
}
