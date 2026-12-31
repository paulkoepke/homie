import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { AppointmentDialog } from '@/components/appointment-dialog'
import { AppointmentRow } from '@/components/appointment-row'
import { ErrorText } from '@/components/error-text'
import { Fact, FactSection } from '@/components/fact-section'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { type AppointmentCategory, findNext } from '@/lib/agenda'
import type { Car } from '@/lib/car'
import { appointmentsQuery, useChangeAppointments } from '@/lib/appointments'
import { CHANGE_ERROR } from '@/lib/messages'

interface NextAppointmentProps {
  title: string
  category: AppointmentCategory
  today: string
  /** Only appointments of this car. */
  car?: Car
}

/** The next appointment of a category, which can be changed or added here. */
export function NextAppointment({ title, category, today, car }: NextAppointmentProps) {
  const appointments = useQuery(appointmentsQuery)
  const change = useChangeAppointments()
  const [open, setOpen] = useState(false)

  if (!appointments.data) return <QueryStatus queries={[appointments]} />

  const next = findNext(appointments.data, category, today, car?.id)

  return (
    <FactSection
      title={title}
      action={
        !next && (
          <Button variant="ghost" className="h-10" onClick={() => setOpen(true)}>
            <Plus aria-hidden />
            Anlegen
          </Button>
        )
      }
    >
      {next ? (
        <button type="button" className="w-full text-left" onClick={() => setOpen(true)}>
          <AppointmentRow appointment={next} today={today} />
        </button>
      ) : (
        <Fact />
      )}
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {open && (
        <AppointmentDialog
          // The stored one, which has the first date of a series.
          appointment={appointments.data.find(({ id }) => id === next?.id)}
          newCategory={category}
          newCar={car}
          today={today}
          onChange={change.mutate}
          onClose={() => setOpen(false)}
        />
      )}
    </FactSection>
  )
}
