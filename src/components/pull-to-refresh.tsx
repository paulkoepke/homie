import { onlineManager } from '@tanstack/react-query'
import { LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isInstalled } from '@/lib/install'
import { refreshData } from '@/lib/query-client'
import { cn } from '@/lib/utils'

/** How far the indicator has to be pulled to reload, in pixels. */
const THRESHOLD = 64
const MAX_PULL = 88
/** Shorter than this, the spinner would only flash. */
const MIN_SPIN_MS = 600

/** Pulling the page down reloads the data. Only for the installed app, browsers have their own. */
export function PullToRefresh() {
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (!isInstalled()) return
    let start: Touch | undefined
    let distance = 0
    const listeners = new AbortController()
    const options = { passive: true, signal: listeners.signal }

    function reset() {
      start = undefined
      distance = 0
      setPull(0)
    }

    async function refresh() {
      // Offline, reloading would wait for a connection.
      if (!onlineManager.isOnline()) return
      setRefreshing(true)
      await Promise.allSettled([
        refreshData(),
        new Promise((resolve) => setTimeout(resolve, MIN_SPIN_MS)),
      ])
      setRefreshing(false)
    }

    document.addEventListener(
      'touchstart',
      ({ touches, target }) => {
        reset()
        // Dialogs are outside of main, and handles for sorting and the chat move things themselves.
        const onPage =
          target instanceof Element &&
          target.closest('main') &&
          !target.closest('.touch-none, [data-own-scroll]')
        if (onPage && touches.length === 1 && window.scrollY <= 0) start = touches[0]
      },
      options,
    )
    document.addEventListener(
      'touchmove',
      ({ touches }) => {
        if (!start) return
        const x = touches[0].clientX - start.clientX
        const y = touches[0].clientY - start.clientY
        // Scrolling down or swiping sideways is something else.
        if (touches.length > 1 || window.scrollY > 0 || (distance === 0 && Math.abs(x) > y)) {
          return reset()
        }
        distance = Math.min(MAX_PULL, Math.max(0, y / 2))
        setPull(distance)
      },
      options,
    )
    document.addEventListener(
      'touchend',
      () => {
        if (distance >= THRESHOLD) void refresh()
        reset()
      },
      options,
    )
    document.addEventListener('touchcancel', reset, options)
    return () => listeners.abort()
  }, [])

  const offset = refreshing ? THRESHOLD : pull
  return (
    <div
      role="status"
      className={cn(
        'pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-10 flex justify-center',
        pull === 0 && 'transition duration-200',
      )}
      style={{ transform: `translateY(${offset - 48}px)`, opacity: offset / THRESHOLD }}
    >
      <span className="grid size-10 place-items-center rounded-full border bg-card text-primary shadow-md">
        <LoaderCircle
          aria-hidden
          className={cn('size-5', refreshing && 'animate-spin')}
          style={refreshing ? undefined : { transform: `rotate(${pull * 4}deg)` }}
        />
      </span>
      {refreshing && <span className="sr-only">Wird aktualisiert</span>}
    </div>
  )
}
