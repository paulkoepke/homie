import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { PageHeader } from '@/components/page-header'
import { ColorDot } from '@/components/person-tag'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { VacationCalendar } from '@/components/vacation-calendar'
import { AllowanceDialog, VacationDayDialog, VacationDialog } from '@/components/vacation-dialogs'
import { useToday } from '@/hooks/use-today'
import { formatDate } from '@/lib/dates'
import { type GermanState, holidays } from '@/lib/holidays'
import { homeQuery } from '@/lib/homes'
import { CHANGE_ERROR } from '@/lib/messages'
import {
  formatDays,
  formatNumber,
  type Vacation,
  vacationBalance,
  type VacationPerson,
  vacationsOn,
} from '@/lib/vacation'
import { useChangeVacations, vacationsQuery } from '@/lib/vacations'

type OpenDialog =
  | { type: 'allowance'; id: string }
  | { type: 'day'; date: string }
  | { type: 'new'; start?: string; end?: string }
  | { type: 'edit'; vacation: Vacation }

const FIRST_YEAR = 2000
const LAST_YEAR = 2100

export function VacationPage() {
  const [params, setParams] = useSearchParams()
  const today = useToday()
  const thisYear = Number(today.slice(0, 4))
  const chosen = Number(params.get('year'))
  const year =
    Number.isInteger(chosen) && chosen >= FIRST_YEAR && chosen <= LAST_YEAR ? chosen : thisYear
  const showYear = (year: number) =>
    setParams(year === thisYear ? {} : { year: String(year) }, { replace: true })

  const vacations = useQuery(vacationsQuery)
  const people = vacations.data
  // Without the state, the calendar still has the holidays of the whole country.
  const home = useQuery(homeQuery)
  const state = home.data?.state ?? null
  const changeVacations = useChangeVacations()
  const [dialog, setDialog] = useState<OpenDialog>()
  /** The first day of a new vacation, while the last one is being chosen. */
  const [start, setStart] = useState<string>()
  const holidaysOfYear = useMemo(() => holidays(year, state), [year, state])

  const selectDay = useCallback(
    (date: string) => {
      if (!people?.length) return
      if (start) {
        setStart(undefined)
        // The days may be tapped in any order.
        const [first, last] = [start, date].toSorted()
        setDialog({ type: 'new', start: first, end: last })
      } else if (vacationsOn(people, date).length > 0) {
        setDialog({ type: 'day', date })
      } else {
        setStart(date)
      }
    },
    [people, start],
  )

  if (!people) {
    return (
      <>
        <PageHeader title="Urlaub" />
        <QueryStatus queries={[vacations]} />
      </>
    )
  }

  const openPerson =
    dialog?.type === 'allowance' ? people.find(({ id }) => id === dialog.id) : undefined
  const dialogProps = {
    people,
    state,
    onChange: changeVacations.mutate,
    onClose: () => setDialog(undefined),
  }

  return (
    <>
      <PageHeader
        title="Urlaub"
        action={
          <Button
            variant="ghost"
            aria-label="Urlaub hinzufügen"
            className="size-11"
            disabled={people.length === 0}
            onClick={() => {
              setStart(undefined)
              setDialog({ type: 'new' })
            }}
          >
            <Plus aria-hidden />
          </Button>
        }
      />
      {changeVacations.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      <div className="mb-4 flex items-center gap-1">
        <Button
          variant="outline"
          aria-label="Vorheriges Jahr"
          className="size-11"
          disabled={year === FIRST_YEAR}
          onClick={() => showYear(year - 1)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <button
          type="button"
          className="min-h-11 flex-1"
          disabled={year === thisYear}
          onClick={() => showYear(thisYear)}
        >
          <span className="block font-semibold">{year}</span>
          <span className="block text-sm text-muted-foreground">
            {year === thisYear ? 'Dieses Jahr' : 'Zu diesem Jahr'}
          </span>
        </button>
        <Button
          variant="outline"
          aria-label="Nächstes Jahr"
          className="size-11"
          disabled={year === LAST_YEAR}
          onClick={() => showYear(year + 1)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <FactSection
        title="Urlaubstage"
        action={
          <Button asChild variant="ghost" className="h-10">
            <Link to="/settings">Personen</Link>
          </Button>
        }
      >
        {people.length === 0 ? (
          <p className="px-4 py-3 text-muted-foreground">Lege zuerst unter „Personen“ an, wer Urlaub hat.</p>
        ) : (
          <ul className="divide-y">
            {people.map((person) => (
              <PersonRow
                key={person.id}
                person={person}
                year={year}
                state={state}
                onEdit={() => setDialog({ type: 'allowance', id: person.id })}
              />
            ))}
          </ul>
        )}
      </FactSection>
      <p className="my-4 text-sm text-muted-foreground">
        Tippe auf den ersten und dann auf den letzten Urlaubstag.
        {home.data && !state && (
          <>
            {' '}
            Für alle Feiertage fehlt noch das Bundesland, du kannst es unter{' '}
            <Link to="/housing" className="font-medium text-primary underline">
              Wohnen
            </Link>{' '}
            bei der Adresse eintragen.
          </>
        )}
      </p>
      <VacationCalendar
        year={year}
        people={people}
        holidays={holidaysOfYear}
        today={today}
        selected={start}
        onSelect={selectDay}
      />
      {start && (
        <div
          role="status"
          className="sticky bottom-24 z-10 mt-4 flex items-center justify-between gap-3 rounded-xl border bg-popover py-2 pr-2 pl-4 shadow-lg"
        >
          <span>
            Ab {formatDate(start, { day: 'numeric', month: 'long' })}. Jetzt den letzten Tag
            antippen.
          </span>
          <Button variant="ghost" className="h-11" onClick={() => setStart(undefined)}>
            Abbrechen
          </Button>
        </div>
      )}
      {dialog?.type === 'allowance' && openPerson && (
        <AllowanceDialog {...dialogProps} person={openPerson} year={year} />
      )}
      {dialog?.type === 'day' && (
        <VacationDayDialog
          date={dialog.date}
          holiday={holidaysOfYear.find(({ date }) => date === dialog.date)?.name}
          people={people}
          onEdit={(vacation) => setDialog({ type: 'edit', vacation })}
          onAdd={() => {
            setStart(dialog.date)
            setDialog(undefined)
          }}
          onClose={dialogProps.onClose}
        />
      )}
      {dialog?.type === 'new' && (
        <VacationDialog {...dialogProps} start={dialog.start} end={dialog.end} />
      )}
      {dialog?.type === 'edit' && <VacationDialog {...dialogProps} vacation={dialog.vacation} />}
    </>
  )
}

interface PersonRowProps {
  person: VacationPerson
  year: number
  state: GermanState | null
  onEdit: () => void
}

function PersonRow({ person, year, state, onEdit }: PersonRowProps) {
  const { planned, total, left } = vacationBalance(person, year, state)
  return (
    <li>
      <button
        type="button"
        className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left"
        onClick={onEdit}
      >
        <ColorDot color={person.color} />
        <span className="min-w-0 flex-1 break-words">
          {person.name}
          <span className="block text-sm text-muted-foreground">
            {total === undefined
              ? `${formatDays(planned)} verplant, Urlaubstage fehlen noch`
              : `${formatNumber(planned)} von ${formatNumber(total)} verplant`}
          </span>
        </span>
        {left !== undefined && (
          <span className={left < 0 ? 'text-destructive' : undefined}>
            <span className="font-heading text-xl font-medium">{formatNumber(Math.abs(left))}</span>{' '}
            <span className="text-sm">{left < 0 ? 'zu viel' : 'übrig'}</span>
          </span>
        )}
        <Pencil aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
  )
}
