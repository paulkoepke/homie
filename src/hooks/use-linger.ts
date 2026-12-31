import { useState } from 'react'
import { prefersReducedMotion } from '@/lib/effects'

/** As long as the animations of a checked line take, see index.css. */
const LINGER_MS = 500

/** Keeps lines that were just checked in their place for a moment, so that the animation is seen. */
export function useLinger<T extends { id: string }>() {
  const [held, setHeld] = useState<ReadonlyMap<string, T>>(new Map())

  return {
    isHeld: (id: string) => held.has(id),
    /** The items with the held ones as they were before. */
    show: (items: T[]) => items.map((item) => held.get(item.id) ?? item),
    hold: (items: T[]) => {
      if (prefersReducedMotion()) return
      setHeld((held) => new Map([...held, ...items.map((item) => [item.id, item] as const)]))
      setTimeout(() => {
        const ids = new Set(items.map(({ id }) => id))
        setHeld((held) => new Map([...held].filter(([id]) => !ids.has(id))))
      }, LINGER_MS)
    },
  }
}
