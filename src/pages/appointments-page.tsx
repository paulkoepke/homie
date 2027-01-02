import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { AppointmentDialog } from '@/components/appointment-dialog'
import { AppointmentRow } from '@/components/appointment-row'
import { ErrorText } from '@/components/error-text'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useNow } from '@/hooks/use-now'
import { useToday } from '@/hooks/use-today'
import { type AgendaEntry, groupByMonth, nextOccurrences, splitAppointments } from '@/lib/agenda'
import { appointmentsQuery, useChangeAppointments } from '@/lib/appointments'
import { birthdayEntries } from '@/lib/birthdays'
import { contactsQuery } from '@/lib/contacts'
import { formatDate } from '@/lib/dates'
import { CHANGE_ERROR } from '@/lib/messages'
import { petEntries } from '@/lib/pet'
import { petsQuery } from '@/lib/pets'

export function AppointmentsPage() {
  const appointments = useQuery(appointmentsQuery)
  const contacts = useQuery(contactsQuery)
  const pets = useQuery(petsQuery)
  const change = useChangeAppointments()
  const today = useToday()
  const now = useNow(false)
  const [openId, setOpenId] = useState<string>()

  if (!appointments.data || !contacts.data || !pets.data) {
    return (
      <>
        <PageHeader title="Termine" />
        <QueryStatus queries={[appointments, contacts, pets]} />
      </>
    )
  }

  const { upcoming, past } = splitAppointments(
    [
      ...nextOccurrences(appointments.data, today, now),
      ...birthdayEntries(contacts.data, pets.data, today),
      ...petEntries(pets.data, today),
    ],
    today,
    now,
  )
  const openAppointment = appointments.data.find(({ id }) => id === openId)

  const renderMonths = (appointments: AgendaEntry[]) =>
    groupByMonth(appointments).map(([month, appointments]) => (
      <section key={month}>
        <h2 className="mb-1 text-sm font-bold text-primary">
          {formatDate(`${month}-01`, { month: 'long', year: 'numeric' })}
        </h2>
        <ul className="divide-y rounded-xl border bg-card">
          {appointments.map((appointment) => (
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
      </section>
    ))

  return (
    <>
      <PageHeader title="Termine" />
      <Button className="mb-5 h-11 w-full" onClick={() => setOpenId('new')}>
        <Plus aria-hidden />
        Neuer Termin
      </Button>
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      <div className="grid gap-5">
        {upcoming.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">Keine anstehenden Termine.</p>
        ) : (
          renderMonths(upcoming)
        )}
        {past.length > 0 && (
          <details>
            <summary className="min-h-11 cursor-pointer py-2 text-muted-foreground">
              Vergangene Termine ({past.length})
            </summary>
            <div className="mt-2 grid gap-5">{renderMonths(past)}</div>
          </details>
        )}
      </div>
      {(openId === 'new' || openAppointment) && (
        <AppointmentDialog
          key={openId}
          appointment={openAppointment}
          today={today}
          onChange={change.mutate}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </>
  )
}
