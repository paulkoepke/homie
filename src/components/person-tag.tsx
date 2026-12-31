import { useQuery } from '@tanstack/react-query'
import { colorClasses } from '@/components/person-colors'
import { cn } from '@/lib/utils'
import type { PersonColor } from '@/lib/vacation'
import { vacationsQuery } from '@/lib/vacations'

/** Someone of the household. Undefined without an id, and until the people are loaded. */
function usePerson(id: string | null | undefined) {
  const people = useQuery(vacationsQuery).data
  return id ? people?.find((person) => person.id === id) : undefined
}

interface PersonProps {
  id: string | null | undefined
  className?: string
}

/** The name in the color of the person. Nothing without a person. */
export function PersonTag({ id, className }: PersonProps) {
  const person = usePerson(id)
  return (
    person && (
      <span
        className={cn(
          'inline-block max-w-28 shrink-0 truncate rounded-full px-2 py-0.5 text-xs font-medium text-foreground',
          colorClasses[person.color],
          className,
        )}
      >
        {person.name}
      </span>
    )
  )
}

/** A stripe at the left edge of the closest positioned element. */
export function PersonStripe({ id }: PersonProps) {
  const person = usePerson(id)
  return (
    person && (
      <span
        aria-hidden
        className={cn('absolute inset-y-2 left-0 w-1 rounded-r-full', colorClasses[person.color])}
      />
    )
  )
}

export const ColorDot = ({ color }: { color: PersonColor }) => (
  <span aria-hidden className={cn('size-4 shrink-0 rounded-full', colorClasses[color])} />
)
