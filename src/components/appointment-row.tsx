import { Cake, Car, Hammer, type LucideIcon, PartyPopper, PawPrint, Plane, Stethoscope, Trash2 } from 'lucide-react'
import { PersonStripe, PersonTag } from '@/components/person-tag'
import {
  type AgendaEntry,
  categoryLabels,
  formatTime,
} from '@/lib/agenda'
import { formatDate, formatDay, repeatLabels } from '@/lib/dates'
import { cn } from '@/lib/utils'

const categoryIcons: Partial<Record<AgendaEntry['category'], LucideIcon>> = {
  doctor: Stethoscope,
  vet: PawPrint,
  home: Hammer,
  leisure: PartyPopper,
  travel: Plane,
  inspection: Car,
  waste: Trash2,
  birthday: Cake,
}

interface CategoryIconProps {
  category: AgendaEntry['category']
  className?: string
}

/** Nothing for general appointments. */
export function CategoryIcon({ category, className }: CategoryIconProps) {
  const Icon = categoryIcons[category]
  return (
    Icon && (
      <Icon
        role="img"
        aria-label={category === 'birthday' ? 'Geburtstag' : categoryLabels[category]}
        className={cn('size-5 shrink-0 text-muted-foreground', className)}
      />
    )
  )
}

interface AppointmentRowProps {
  appointment: AgendaEntry
  today: string
}

/** The content of a line in a list of appointments. */
export function AppointmentRow({ appointment, today }: AppointmentRowProps) {
  const { title, date, time, category, note, repeat_unit, person_id } = appointment
  return (
    <span className="relative flex min-h-16 items-center gap-3 p-2">
      <PersonStripe id={person_id} />
      <span
        className={cn(
          'w-12 shrink-0 rounded-lg bg-muted py-1 text-center text-sm',
          date === today && 'bg-primary text-primary-foreground',
        )}
      >
        <span className="block font-bold">{formatDate(date, { day: 'numeric' })}</span>
        {formatDate(date, { month: 'short' })}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words">{title}</span>
        <span className="block text-sm text-muted-foreground">
          {[
            formatDay(date, today, { weekday: 'long' }),
            time && formatTime(time),
            repeat_unit && repeatLabels[repeat_unit][0].toLowerCase(),
          ]
            .filter(Boolean)
            .join(', ')}
        </span>
        {note && <span className="block truncate text-sm text-muted-foreground">{note}</span>}
      </span>
      <PersonTag id={person_id} />
      <CategoryIcon
        category={category}
        className={cn(
          'mr-1',
          category === 'birthday' && date === today && 'text-primary motion-safe:animate-wiggle',
        )}
      />
    </span>
  )
}
