import { useQuery } from '@tanstack/react-query'
import type { LucideIcon } from 'lucide-react'
import { CENTERED } from '@/lib/image-position'
import { imageQuery } from '@/lib/images'
import { cn } from '@/lib/utils'

interface StoredImageProps {
  path: string | null
  /** The placeholder. */
  icon: LucideIcon
  className?: string
  /** Which part shows if the picture does not fit, in percent. Centered by default. */
  position?: number
}

/** An uploaded picture, or a placeholder. Decorative, the name is next to it. */
export function StoredImage({ path, icon: Icon, className, position = CENTERED }: StoredImageProps) {
  const image = useQuery({ ...imageQuery(path ?? ''), enabled: Boolean(path) })

  if (path && image.data) {
    return (
      <img
        src={image.data}
        alt=""
        className={cn('shrink-0 object-cover', className)}
        style={{ objectPosition: `${position}% ${position}%` }}
      />
    )
  }
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center bg-muted text-muted-foreground', className)}
    >
      <Icon className="size-5" />
    </span>
  )
}
