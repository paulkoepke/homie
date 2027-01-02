import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AppointmentDialog } from '@/components/appointment-dialog'
import { AppointmentRow } from '@/components/appointment-row'
import { CountdownRow } from '@/components/countdown-row'
import { ErrorText } from '@/components/error-text'
import { PageHeader } from '@/components/page-header'
import { PersonTag } from '@/components/person-tag'
import { QueryStatus } from '@/components/query-status'
import { RecipeImage } from '@/components/recipe-image'
import { TodoRow } from '@/components/todo-row'
import { WeatherCard } from '@/components/weather-card'
import { useCountdownConfetti } from '@/hooks/use-countdown-confetti'
import { useNow } from '@/hooks/use-now'
import { useToggleTodo } from '@/hooks/use-toggle-todo'
import { useToday } from '@/hooks/use-today'
import { type AgendaEntry, homeAgenda, nextOccurrences } from '@/lib/agenda'
import { appointmentsQuery, useChangeAppointments } from '@/lib/appointments'
import { birthdayEntries } from '@/lib/birthdays'
import { recipesQuery } from '@/lib/catalog'
import { contactsQuery } from '@/lib/contacts'
import { splitCountdowns } from '@/lib/countdown'
import { useCountdowns } from '@/lib/countdowns'
import { formatDate, formatDay } from '@/lib/dates'
import { celebrateOnce } from '@/lib/effects'
import { groupItems } from '@/lib/list-items'
import { upcomingMealsQuery } from '@/lib/meal-plan'
import { CHANGE_ERROR } from '@/lib/messages'
import { petEntries } from '@/lib/pet'
import { petsQuery } from '@/lib/pets'
import { listItemsQuery, shoppingListsQuery } from '@/lib/shopping'
import { storedUserMetadata } from '@/lib/supabase'
import { dueTodos, splitTodos } from '@/lib/todo-lists'
import { todoListsQuery, useChangeTodos } from '@/lib/todos'

const MAX_APPOINTMENTS = 5

/** What is coming up, at a glance. Every part loads on its own. */
export function HomePage() {
  const today = useToday()
  const name = storedUserMetadata()?.name

  return (
    <>
      <PageHeader title={name ? `Hallo ${name}` : 'Hallo'} />
      <p className="-mt-4 mb-6 text-muted-foreground">
        {formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}
      </p>
      <div className="grid gap-6">
        <WeatherCard />
        <WasteHint today={today} />
        <PinnedCountdowns />
        <DueTodos today={today} />
        <NextMeal today={today} />
        <NextAppointments today={today} />
        <OpenLists />
      </div>
    </>
  )
}

/** Only there the day before a bin is collected. */
function WasteHint({ today }: { today: string }) {
  const appointments = useQuery(appointmentsQuery)
  const now = useNow(false)
  const { waste } = homeAgenda(nextOccurrences(appointments.data ?? [], today, now), today, now)

  if (waste.length === 0) return null
  return (
    <Link
      to="/appointments"
      className="flex min-h-14 items-center gap-3 rounded-xl bg-secondary px-4 py-2 text-secondary-foreground"
    >
      <Trash2 aria-hidden className="size-5 shrink-0" />
      <span className="min-w-0 flex-1">
        {waste.map(({ id, title, date, person_id }) => (
          <span key={id} className="block break-words">
            <span className="font-bold">{formatDay(date, today, {})}:</span> {title}{' '}
            <PersonTag id={person_id} className="align-middle" />
          </span>
        ))}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  )
}

/** Only there when a countdown is set to be shown here and has not reached zero. */
function PinnedCountdowns() {
  const { countdowns, data } = useCountdowns()
  const pinned = countdowns?.filter((countdown) => countdown.pinned) ?? []
  const now = useNow(pinned.length > 0)
  const { down, up } = data ? splitCountdowns(pinned, data, now) : { down: [], up: [] }
  useCountdownConfetti(down, now)
  const entries = [...down, ...up]

  if (entries.length === 0) return null
  return (
    <HomeSection title="Countdowns">
      <ul className="divide-y rounded-xl border bg-card">
        {entries.map((entry) => (
          <li key={entry.countdown.id}>
            <Link to="/countdowns" className="block">
              <CountdownRow entry={entry} now={now} />
            </Link>
          </li>
        ))}
      </ul>
    </HomeSection>
  )
}

/** Only there when something is due. */
function DueTodos({ today }: { today: string }) {
  const lists = useQuery(todoListsQuery)
  const change = useChangeTodos()
  const { toggle, isHeld, show } = useToggleTodo(change.mutate, today)
  const todos = lists.data?.flatMap((list) => list.todos) ?? []
  const due = dueTodos(show(todos), today)

  if (due.length === 0 && !change.isError) return null
  return (
    <HomeSection title="Fällig">
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {due.length > 0 && (
        <ul className="divide-y rounded-xl border bg-card">
          {due.map((todo) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              today={today}
              leaving={isHeld(todo.id)}
              onToggle={() =>
                toggle(
                  todo,
                  todos.filter(({ list_id }) => list_id === todo.list_id),
                )
              }
            >
              <Link
                to={`/todos/${todo.list_id}`}
                aria-label={`Liste mit ${todo.title} öffnen`}
                className="grid size-11 shrink-0 place-items-center text-muted-foreground"
              >
                <ChevronRight aria-hidden className="size-5" />
              </Link>
            </TodoRow>
          ))}
        </ul>
      )}
    </HomeSection>
  )
}

function NextMeal({ today }: { today: string }) {
  const meals = useQuery(upcomingMealsQuery)
  const recipes = useQuery(recipesQuery)
  // The stored meals may be from an earlier day.
  const meal = meals.data?.find((meal) => meal.date >= today)
  const recipe = recipes.data?.find((recipe) => recipe.id === meal?.recipe_id)

  return (
    <HomeSection title="Nächstes Essen">
      {!meals.data || !recipes.data ? (
        <QueryStatus queries={[meals, recipes]} />
      ) : meal && recipe ? (
        <Link
          to={`/week?week=${meal.date}`}
          className="flex items-center gap-3 rounded-xl border bg-card p-3"
        >
          <RecipeImage path={recipe.image_path} className="h-20 w-28 rounded-lg" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-primary">
              {formatDay(meal.date, today, { weekday: 'long', day: 'numeric', month: 'long' })}
            </span>
            <span className="block font-heading text-xl leading-snug font-medium break-words">
              {recipe.name}
            </span>
            {recipe.description && (
              <span className="block truncate text-sm text-muted-foreground">
                {recipe.description}
              </span>
            )}
          </span>
        </Link>
      ) : (
        <EmptyLink to="/week">Noch nichts geplant. Gericht wählen</EmptyLink>
      )}
    </HomeSection>
  )
}

function NextAppointments({ today }: { today: string }) {
  const appointments = useQuery(appointmentsQuery)
  const contacts = useQuery(contactsQuery)
  const pets = useQuery(petsQuery)
  const change = useChangeAppointments()
  const now = useNow(false)
  const [openId, setOpenId] = useState<string>()
  const openAppointment = appointments.data?.find(({ id }) => id === openId)
  const { next } = homeAgenda<AgendaEntry>(
    [
      ...nextOccurrences(appointments.data ?? [], today, now),
      ...birthdayEntries(contacts.data ?? [], pets.data ?? [], today),
      ...petEntries(pets.data ?? [], today),
    ],
    today,
    now,
  )
  const isBirthday = next.some(({ category, date }) => category === 'birthday' && date === today)
  useEffect(() => {
    if (isBirthday) celebrateOnce('birthday', today)
  }, [isBirthday, today])

  return (
    <HomeSection title="Nächste Termine">
      {!appointments.data || !contacts.data || !pets.data ? (
        <QueryStatus queries={[appointments, contacts, pets]} />
      ) : next.length === 0 ? (
        <EmptyLink to="/appointments">Keine anstehenden Termine. Termin anlegen</EmptyLink>
      ) : (
        <div className="rounded-xl border bg-card">
          <ul className="divide-y">
            {next.slice(0, MAX_APPOINTMENTS).map((appointment) => (
              <li key={appointment.id}>
                {appointment.url ? (
                  <Link to={appointment.url} className="block">
                    <AppointmentRow appointment={appointment} today={today} />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => setOpenId(appointment.id)}
                  >
                    <AppointmentRow appointment={appointment} today={today} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {next.length > MAX_APPOINTMENTS && (
            <Link
              to="/appointments"
              className="flex min-h-11 items-center gap-3 border-t px-3 py-2 text-sm text-muted-foreground"
            >
              <span className="flex-1">{next.length - MAX_APPOINTMENTS} weitere</span>
              <ChevronRight aria-hidden className="size-5" />
            </Link>
          )}
        </div>
      )}
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {openAppointment && (
        <AppointmentDialog
          key={openAppointment.id}
          appointment={openAppointment}
          today={today}
          onChange={change.mutate}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </HomeSection>
  )
}

/** The shopping lists and todos with something left to do. */
function OpenLists() {
  const lists = useQuery(shoppingListsQuery)
  const items = useQuery(listItemsQuery)
  const todoLists = useQuery(todoListsQuery)

  if (!lists.data || !items.data || !todoLists.data) {
    return <QueryStatus queries={[lists, items, todoLists]} />
  }

  // Counts lines as the list shows them, not every source of an ingredient.
  const openItems = items.data.filter((item) => !item.checked_at)
  const rows = [
    ...lists.data.map((list) => ({
      to: `/lists/${list.id}`,
      label: list.name,
      count: groupItems(openItems.filter((item) => item.list_id === list.id)).length,
    })),
    {
      to: '/todos',
      label: 'Todos',
      count: splitTodos(todoLists.data.flatMap((list) => list.todos)).open.length,
    },
  ].filter(({ count }) => count > 0)

  return (
    <HomeSection title="Noch offen">
      {rows.length === 0 && <p className="text-muted-foreground">Alles erledigt.</p>}
      <ul className="divide-y rounded-xl border bg-card empty:hidden">
        {rows.map(({ to, label, count }) => (
          <li key={to}>
            <Link to={to} className="flex min-h-13 items-center gap-3 py-2 pr-3 pl-4">
              <span className="min-w-0 flex-1 truncate">{label}</span>
              <span className="shrink-0 text-sm text-muted-foreground">{count}</span>
              <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </HomeSection>
  )
}

function HomeSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-bold text-muted-foreground">{title}</h2>
      {children}
    </section>
  )
}

function EmptyLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="flex min-h-14 items-center gap-3 rounded-xl border border-dashed px-4 py-2 text-muted-foreground"
    >
      <span className="flex-1">{children}</span>
      <ChevronRight aria-hidden className="size-5" />
    </Link>
  )
}
