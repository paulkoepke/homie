import { memo, useMemo } from 'react'
import { colorClasses } from '@/components/person-colors'
import { formatDate, isWeekend } from '@/lib/dates'
import type { Holiday } from '@/lib/holidays'
import { cn } from '@/lib/utils'
import { isHalfDay, monthDays, type VacationPerson, vacationsOn } from '@/lib/vacation'

const months = Array.from({ length: 12 }, (_, index) => index + 1)
const weekdays = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

const monthDate = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}-01`

interface VacationCalendarProps {
  year: number
  people: VacationPerson[]
  holidays: Holiday[]
  today: string
  /** The first day of a vacation that is being chosen. */
  selected?: string
  onSelect: (date: string) => void
}

/** All months of a year, with everyone's vacations in their color. */
export function VacationCalendar({ year, holidays, ...props }: VacationCalendarProps) {
  const holidayNames = useMemo(
    () => new Map(holidays.map(({ date, name }) => [date, name])),
    [holidays],
  )
  return (
    <>
      <nav aria-label="Monate" className="mb-4 grid grid-cols-6 gap-1">
        {months.map((month) => (
          <button
            key={month}
            type="button"
            className="min-h-10 rounded-lg bg-muted text-sm"
            onClick={() =>
              document.getElementById(`month-${month}`)?.scrollIntoView({ behavior: 'smooth' })
            }
          >
            {formatDate(monthDate(year, month), { month: 'short' })}
          </button>
        ))}
      </nav>
      <div className="grid gap-6 sm:grid-cols-2">
        {months.map((month) => (
          <Month key={month} year={year} month={month} holidayNames={holidayNames} {...props} />
        ))}
      </div>
    </>
  )
}

interface MonthProps extends Omit<VacationCalendarProps, 'holidays'> {
  month: number
  holidayNames: Map<string, string>
}

const Month = memo(function Month({
  year,
  month,
  people,
  holidayNames,
  today,
  selected,
  onSelect,
}: MonthProps) {
  const days = monthDays(year, month)
  const holidays = days.flatMap((date) => {
    const name = date && holidayNames.get(date)
    return name ? [{ date, name }] : []
  })
  return (
    <section id={`month-${month}`} className="scroll-mt-4">
      <h2 className="mb-1 text-sm font-bold text-primary">
        {formatDate(monthDate(year, month), { month: 'long' })}
      </h2>
      <div className="rounded-xl border bg-card p-2">
        <div aria-hidden className="grid grid-cols-7 pb-1 text-center text-xs text-muted-foreground">
          {weekdays.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {days.map((date, index) =>
            date ? (
              <Day
                key={date}
                date={date}
                people={people}
                holiday={holidayNames.get(date)}
                isToday={date === today}
                isSelected={date === selected}
                onSelect={onSelect}
              />
            ) : (
              <span key={index} />
            ),
          )}
        </div>
        {holidays.length > 0 && (
          <ul className="mt-2 grid gap-0.5 border-t px-1 pt-2 text-xs text-muted-foreground">
            {holidays.map(({ date, name }) => (
              <li key={date}>
                {formatDate(date, { weekday: 'short', day: 'numeric', month: 'numeric' })} {name}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
})

interface DayProps {
  date: string
  people: VacationPerson[]
  holiday?: string
  isToday: boolean
  isSelected: boolean
  onSelect: (date: string) => void
}

function Day({ date, people, holiday, isToday, isSelected, onSelect }: DayProps) {
  const vacations = vacationsOn(people, date)
  // These days cost nothing, so the colors are only hinted at.
  const isFree = Boolean(holiday) || isWeekend(date)
  const label = [
    formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' }),
    holiday,
    ...vacations.map(({ person, vacation }) =>
      isHalfDay(vacation, date) ? `${person.name} halber Tag` : person.name,
    ),
  ]
  return (
    <button
      type="button"
      aria-label={label.filter(Boolean).join(', ')}
      aria-pressed={isSelected}
      className={cn(
        'relative h-10 overflow-hidden text-sm',
        holiday && 'bg-input font-bold',
        isWeekend(date) && !holiday && 'text-muted-foreground',
        isToday && 'rounded-md',
        isSelected && 'rounded-md bg-primary text-primary-foreground',
      )}
      onClick={() => onSelect(date)}
    >
      {!isSelected && vacations.length > 0 && (
        <span className={cn('absolute inset-0 flex items-end', isFree && 'opacity-35')}>
          {vacations.map(({ person, vacation }) => (
            <span
              key={vacation.id}
              className={cn(
                'flex-1',
                isHalfDay(vacation, date) ? 'h-1/2' : 'h-full',
                colorClasses[person.color],
              )}
            />
          ))}
        </span>
      )}
      {/* On its own, because the colors would cover it. */}
      {isToday && <span className="absolute inset-0 rounded-md ring-2 ring-primary ring-inset" />}
      <span className="relative">{Number(date.slice(8))}</span>
    </button>
  )
}
