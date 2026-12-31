import { useQuery } from '@tanstack/react-query'
import { CalendarClock, ChevronLeft, ChevronRight, Plus, PartyPopper, ShoppingCart, Shuffle } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AppointmentDialog } from '@/components/appointment-dialog'
import { CategoryIcon } from '@/components/appointment-row'
import { ErrorText } from '@/components/error-text'
import { MealDialog } from '@/components/meal-dialog'
import { PageHeader } from '@/components/page-header'
import { ColorDot, PersonStripe, PersonTag } from '@/components/person-tag'
import { QueryStatus } from '@/components/query-status'
import { RecipeImage } from '@/components/recipe-image'
import { Button } from '@/components/ui/button'
import { WeatherIcon } from '@/components/weather-icon'
import { useToday } from '@/hooks/use-today'
import { useWeather } from '@/hooks/use-weather'
import { type AgendaEntry, formatTime, nextOccurrences, splitAppointments } from '@/lib/agenda'
import { appointmentsQuery, useChangeAppointments } from '@/lib/appointments'
import { autoPlanOptions } from '@/lib/auto-plan'
import { birthdayEntries } from '@/lib/birthdays'
import { categoriesQuery, ingredientsQuery, recipesQuery } from '@/lib/catalog'
import { contactsQuery } from '@/lib/contacts'
import { addDays, formatDate, isDateString, startOfWeek } from '@/lib/dates'
import { holidays } from '@/lib/holidays'
import { homeQuery } from '@/lib/homes'
import { mealPlanQuery, useFillMeals } from '@/lib/meal-plan'
import { CHANGE_ERROR, CONNECTION_ERROR } from '@/lib/messages'
import { treatmentEntries } from '@/lib/pet'
import { petsQuery } from '@/lib/pets'
import { listItemsQuery, shoppingListsQuery } from '@/lib/shopping'
import { cn } from '@/lib/utils'
import { type VacationPerson, vacationsOn } from '@/lib/vacation'
import { vacationsQuery } from '@/lib/vacations'
import { formatTemperature } from '@/lib/weather'

export function WeekPage() {
  const [params, setParams] = useSearchParams()
  const today = useToday()
  const thisWeek = startOfWeek(today)
  const week = params.get('week')
  const monday = isDateString(week) ? startOfWeek(week) : thisWeek
  const showWeek = (monday: string) =>
    setParams(monday === thisWeek ? {} : { week: monday }, { replace: true })

  return (
    <>
      <PageHeader title="Woche" />
      <div className="mb-4 flex items-center gap-1">
        <Button
          variant="outline"
          aria-label="Vorherige Woche"
          className="size-11"
          onClick={() => showWeek(addDays(monday, -7))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <button
          type="button"
          className="min-h-11 flex-1"
          disabled={monday === thisWeek}
          onClick={() => showWeek(thisWeek)}
        >
          <span className="block font-semibold">
            {formatDate(monday, { day: 'numeric', month: 'short' })} –{' '}
            {formatDate(addDays(monday, 6), { day: 'numeric', month: 'short' })}
          </span>
          <span className="block text-sm text-muted-foreground">
            {monday === thisWeek ? 'Diese Woche' : 'Zu dieser Woche'}
          </span>
        </button>
        <Button
          variant="outline"
          aria-label="Nächste Woche"
          className="size-11"
          onClick={() => showWeek(addDays(monday, 7))}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <Week key={monday} monday={monday} today={today} />
    </>
  )
}

/** The meal and the appointments of every day. */
function Week({ monday, today }: { monday: string; today: string }) {
  const meals = useQuery(mealPlanQuery(monday))
  const recipes = useQuery(recipesQuery)
  const ingredients = useQuery(ingredientsQuery)
  const categories = useQuery(categoriesQuery)
  const lists = useQuery(shoppingListsQuery)
  const listItems = useQuery(listItemsQuery)
  const appointments = useQuery(appointmentsQuery)
  const contacts = useQuery(contactsQuery)
  const pets = useQuery(petsQuery)
  // Only extras, the week also shows without them.
  const { weather } = useWeather()
  const home = useQuery(homeQuery)
  const vacations = useQuery(vacationsQuery)
  const changeAppointments = useChangeAppointments()
  const [openAppointmentId, setOpenAppointmentId] = useState<string>()
  const [openDate, setOpenDate] = useState<string>()
  // The free days that were filled just now, their meals pop in one after the other.
  const [filledDates, setFilledDates] = useState<string[]>([])

  if (
    !meals.data ||
    !recipes.data ||
    !ingredients.data ||
    !categories.data ||
    !lists.data ||
    !listItems.data ||
    !appointments.data ||
    !contacts.data ||
    !pets.data
  ) {
    return (
      <QueryStatus
        queries={[
          meals,
          recipes,
          ingredients,
          categories,
          lists,
          listItems,
          appointments,
          contacts,
          pets,
        ]}
      />
    )
  }

  // Repeating ones and birthdays as seen from this week, which may be long ago or next year.
  const { upcoming: entries } = splitAppointments(
    [
      ...nextOccurrences(appointments.data, monday),
      ...birthdayEntries(contacts.data, pets.data, monday),
      ...treatmentEntries(pets.data, today),
    ],
    monday,
  )

  const holidaysOfYear = (date: string) => holidays(Number(date.slice(0, 4)), home.data?.state)

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index)
    const meal = meals.data.find((meal) => meal.date === date)
    return {
      date,
      meal,
      weather: date >= today ? weather.data?.days.find((day) => day.date === date) : undefined,
      entries: entries.filter((entry) => entry.date === date),
      holiday: holidaysOfYear(date).find((holiday) => holiday.date === date)?.name,
      away: vacationsOn(vacations.data ?? [], date).map(({ person }) => person),
      recipe: recipes.data.find((recipe) => recipe.id === meal?.recipe_id),
      // Compares the recipe as well, the meal of the day may have been replaced.
      listItems: listItems.data.filter(
        (item) => meal && item.meal_plan_id === meal.id && item.recipe_id === meal.recipe_id,
      ),
    }
  })
  const openDay = days.find((day) => day.date === openDate)
  const openAppointment = appointments.data.find(({ id }) => id === openAppointmentId)

  return (
    <>
      {changeAppointments.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      <ul className="grid gap-2">
        {days.map(({ date, recipe, listItems, entries, holiday, away, weather }) => (
          <li
            key={date}
            className={cn(
              'rounded-xl border',
              (recipe || entries.length > 0) && 'bg-card',
              date === today && 'border-primary',
            )}
          >
            <button
              type="button"
              className="flex min-h-16 w-full items-center gap-3 p-2 text-left"
              onClick={() => setOpenDate(date)}
            >
              <span
                className={cn(
                  'w-12 shrink-0 rounded-lg bg-muted py-1 text-center text-sm',
                  date === today && 'bg-primary text-primary-foreground',
                )}
              >
                <span className="block font-bold">{formatDate(date, { weekday: 'short' })}</span>
                {formatDate(date, { day: 'numeric' })}
              </span>
              {recipe ? (
                <span
                  className={cn(
                    'flex min-w-0 flex-1 items-center gap-3',
                    filledDates.includes(date) && 'motion-safe:animate-pop',
                  )}
                  style={{ animationDelay: `${filledDates.indexOf(date) * 120}ms` }}
                >
                  {recipe.image_path && (
                    <RecipeImage path={recipe.image_path} className="h-12 w-16 rounded-lg" />
                  )}
                  <span className="min-w-0 flex-1 font-heading text-lg leading-snug">
                    {recipe.name}
                  </span>
                </span>
              ) : (
                <span className="flex flex-1 items-center gap-2 text-muted-foreground">
                  <Plus aria-hidden className="size-4" />
                  Gericht wählen
                </span>
              )}
              {weather && (
                <span className="mr-1 grid shrink-0 justify-items-center text-xs text-muted-foreground">
                  <WeatherIcon code={weather.code} />
                  {formatTemperature(weather.max)}
                </span>
              )}
              {listItems.length > 0 && (
                <ShoppingCart
                  role="img"
                  aria-label="Steht auf der Einkaufsliste"
                  className="mr-2 size-5 shrink-0 text-primary"
                />
              )}
            </button>
            {(holiday || away.length > 0) && <DaysOff date={date} holiday={holiday} away={away} />}
            {entries.length > 0 && (
              <ul className="mx-2 divide-y border-t">
                {entries.map((entry) => (
                  <li key={entry.id}>
                    <DayEntry entry={entry} onOpen={() => setOpenAppointmentId(entry.id)} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      <FillWeek
        options={autoPlanOptions(days, recipes.data, today)}
        onFill={setFilledDates}
      />
      {openDay && (
        <MealDialog
          {...openDay}
          recipes={recipes.data}
          ingredients={ingredients.data}
          categories={categories.data}
          lists={lists.data}
          onClose={() => setOpenDate(undefined)}
        />
      )}
      {openAppointment && (
        <AppointmentDialog
          key={openAppointment.id}
          appointment={openAppointment}
          today={today}
          onChange={changeAppointments.mutate}
          onClose={() => setOpenAppointmentId(undefined)}
        />
      )}
    </>
  )
}

interface FillWeekProps {
  options: ReturnType<typeof autoPlanOptions>
  onFill: (dates: string[]) => void
}

/** Plans recipes that were not planned for a while for the free days, once there are enough to have none twice. */
function FillWeek({ options, onFill }: FillWeekProps) {
  const fill = useFillMeals()
  const missing = options.freeDates.length - options.recipeIds.length

  if (options.freeDates.length === 0) return null
  return (
    <div className="mt-4 grid gap-2">
      <Button
        variant="outline"
        className="h-11"
        disabled={missing > 0 || fill.isPending}
        onClick={() => {
          onFill(options.freeDates)
          fill.mutate(options)
        }}
      >
        <Shuffle aria-hidden />
        Freie Tage auffüllen
      </Button>
      {missing > 0 && (
        <p className="text-center text-sm text-muted-foreground">
          Dafür {missing === 1 ? 'fehlt noch 1 Rezept' : `fehlen noch ${missing} Rezepte`}.
        </p>
      )}
      {fill.isError && <ErrorText>{CONNECTION_ERROR}</ErrorText>}
    </div>
  )
}

interface DaysOffProps {
  date: string
  holiday?: string
  away: VacationPerson[]
}

/** The holiday and who is on vacation, in one line that opens the calendar. */
function DaysOff({ date, holiday, away }: DaysOffProps) {
  return (
    <Link
      to={`/vacation?year=${date.slice(0, 4)}`}
      className="mx-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-sm"
    >
      {holiday && (
        <span className="flex items-center gap-2 font-medium">
          <PartyPopper aria-hidden className="size-4 text-primary" />
          {holiday}
        </span>
      )}
      {away.map(({ id, name, color }) => (
        <span key={id} className="flex items-center gap-2">
          <ColorDot color={color} />
          {name} hat Urlaub
        </span>
      ))}
    </Link>
  )
}

/** One line below the meal. Birthdays open the contact or pet, everything else can be edited. */
function DayEntry({ entry, onOpen }: { entry: AgendaEntry; onOpen: () => void }) {
  const className = 'relative flex min-h-11 w-full items-center gap-3 py-2 text-left'
  const content = (
    <>
      <PersonStripe id={entry.person_id} />
      <span className="flex w-12 shrink-0 justify-center">
        {entry.category === 'general' ? (
          <CalendarClock aria-hidden className="size-5 text-muted-foreground" />
        ) : (
          <CategoryIcon category={entry.category} />
        )}
      </span>
      <span className="min-w-0 flex-1 break-words">{entry.title}</span>
      <PersonTag id={entry.person_id} />
      {entry.time && (
        <span className="shrink-0 text-sm text-muted-foreground">{formatTime(entry.time)}</span>
      )}
    </>
  )
  return entry.url ? (
    <Link to={entry.url} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" className={className} onClick={onOpen}>
      {content}
    </button>
  )
}
