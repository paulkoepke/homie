import { type KeyboardEvent, type PointerEvent, type ReactNode, useRef } from 'react'
import { clampPosition, dragPosition } from '@/lib/image-position'

const KEY_STEPS: Record<string, number> = {
  ArrowUp: -5,
  ArrowLeft: -5,
  ArrowDown: 5,
  ArrowRight: 5,
}

interface ImagePositionFieldProps {
  value: number
  onChange: (position: number) => void
  /** The picture, filling its frame. */
  children: ReactNode
}

/** Lets a picture be dragged within its frame to choose the visible part. */
export function ImagePositionField({ value, onChange, children }: ImagePositionFieldProps) {
  const start = useRef<{ x: number; y: number; value: number }>(null)

  function handleDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = { x: event.clientX, y: event.clientY, value }
  }

  function handleMove(event: PointerEvent<HTMLDivElement>) {
    const image = event.currentTarget.querySelector('img')
    if (!start.current || !event.isPrimary || !image) return
    const { x, y, value: startValue } = start.current
    onChange(
      dragPosition(
        startValue,
        { x: event.clientX - x, y: event.clientY - y },
        { width: image.clientWidth, height: image.clientHeight },
        { width: image.naturalWidth, height: image.naturalHeight },
      ),
    )
  }

  function handleEnd(event: PointerEvent<HTMLDivElement>) {
    if (event.isPrimary) start.current = null
  }

  function handleKey(event: KeyboardEvent) {
    const step = KEY_STEPS[event.key]
    if (!step) return
    event.preventDefault()
    onChange(clampPosition(value + step))
  }

  return (
    <div className="grid gap-1">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Bildausschnitt"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        className="cursor-grab touch-none rounded-xl outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing *:pointer-events-none"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleEnd}
        onPointerCancel={handleEnd}
        onKeyDown={handleKey}
      >
        {children}
      </div>
      <p className="text-sm text-muted-foreground">Zieh am Bild, um den Ausschnitt zu verschieben.</p>
    </div>
  )
}
