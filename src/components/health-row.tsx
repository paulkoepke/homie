import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface HealthRowProps {
  icon: LucideIcon
  title: string
  details: ReactNode[]
  highlighted?: boolean
  onOpen: () => void
}

/** A check or vaccination in a list. */
export function HealthRow({ icon: Icon, title, details, highlighted, onOpen }: HealthRowProps) {
  return (
    <button
      type="button"
      className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left"
      onClick={onOpen}
    >
      <Icon
        aria-hidden
        className={cn('size-6 shrink-0', highlighted ? 'text-primary' : 'text-muted-foreground')}
      />
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-lg font-medium break-words">{title}</span>
        {details.filter(Boolean).map((detail, index) => (
          <span key={index} className="block text-sm break-words text-muted-foreground">
            {detail}
          </span>
        ))}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
    </button>
  )
}

/** Entries that someone does not want to see, folded up. */
export function HiddenEntries({ children }: { children: ReactNode }) {
  return (
    <details>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold text-muted-foreground">
        Ausgeblendet
      </summary>
      <div className="rounded-xl border bg-card">{children}</div>
    </details>
  )
}
