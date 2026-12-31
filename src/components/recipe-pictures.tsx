import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { type UIEvent, useState } from 'react'
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch'
import { Button } from '@/components/ui/button'
import { imageQuery } from '@/lib/images'
import { cn } from '@/lib/utils'

interface Picture {
  path: string
  label: string
}

/** The pictures of a recipe side by side, to swipe through. A tap shows one full screen. */
export function RecipePictures({ pictures }: { pictures: Picture[] }) {
  const [current, setCurrent] = useState(0)

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    const { scrollLeft, clientWidth } = event.currentTarget
    setCurrent(Math.round(scrollLeft / clientWidth))
  }

  return (
    <div className="grid gap-2">
      <div
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-xl [scrollbar-width:none]"
      >
        {pictures.map((picture) => (
          <Slide key={picture.path} {...picture} />
        ))}
      </div>
      {pictures.length > 1 && (
        <div aria-hidden className="flex justify-center gap-1.5">
          {pictures.map((picture, index) => (
            <span
              key={picture.path}
              className={cn('size-2 rounded-full', index === current ? 'bg-primary' : 'bg-muted')}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function Slide({ path, label }: Picture) {
  const { data } = useQuery(imageQuery(path))
  const frame = 'aspect-3/2 w-full shrink-0 snap-center'

  if (!data) return <span aria-hidden className={cn(frame, 'bg-muted')} />
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger aria-label={`${label} vergrößern`} className={frame}>
        {/* The whole card, its text is at the edges. */}
        <img src={data} alt="" className="size-full bg-muted object-contain" />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 touch-none bg-black"
        >
          <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
          {/* Pinch or double tap to zoom, drag to move. */}
          <TransformWrapper maxScale={6} doubleClick={{ mode: 'toggle', step: 1 }}>
            <TransformComponent
              wrapperStyle={{ width: '100%', height: '100%' }}
              contentStyle={{ width: '100%', height: '100%' }}
            >
              <img src={data} alt={label} className="size-full object-contain" />
            </TransformComponent>
          </TransformWrapper>
          <DialogPrimitive.Close asChild>
            <Button
              variant="secondary"
              aria-label="Schließen"
              className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3 size-11 rounded-full"
            >
              <X aria-hidden />
            </Button>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
