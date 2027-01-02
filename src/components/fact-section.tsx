import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface FactSectionProps {
  title: string
  action?: ReactNode
  /** For what needs attention. */
  highlighted?: boolean
  children: ReactNode
}

/** A titled card on the pages of the pet, the car, the home and contacts. */
export function FactSection({ title, action, highlighted, children }: FactSectionProps) {
  return (
    <section>
      <div className="mb-1 flex min-h-10 items-center justify-between">
        <h2 className="text-sm font-bold text-primary">{title}</h2>
        {action}
      </div>
      <div className={cn('rounded-xl border bg-card', highlighted && 'border-primary bg-secondary')}>
        {children}
      </div>
    </section>
  )
}

export function Fact({ value, detail }: { value?: string | null; detail?: string | null }) {
  if (!value) return <p className="px-4 py-3 text-muted-foreground">Noch nicht eingetragen.</p>
  return (
    <div className="min-w-0 flex-1 px-4 py-3">
      <p className="font-heading text-xl font-medium break-words">{value}</p>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </div>
  )
}

export type FactList = [label: string, value: ReactNode][]

/** Only shows what was filled in. */
export function Facts({ facts }: { facts: FactList }) {
  const known = facts.filter(([, value]) => value)
  if (known.length === 0) return null
  return (
    <dl className="grid gap-3 px-4 py-3">
      {known.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-muted-foreground">{label}</dt>
          {/* One tap selects all of it, for copying. */}
          <dd className="break-words whitespace-pre-line select-all">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
