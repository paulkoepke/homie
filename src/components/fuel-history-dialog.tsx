import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { FuelChart } from '@/components/fuel-chart'
import { QueryStatus } from '@/components/query-status'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToday } from '@/hooks/use-today'
import { formatDate } from '@/lib/dates'
import {
  cheapest,
  type FuelGrade,
  fuelLabels,
  type FuelStation,
  type HourPrices,
  pricesByDay,
  pricesByHour,
} from '@/lib/fuel'
import { fuelHistoryQuery } from '@/lib/fuel-stations'

interface FuelHistoryDialogProps {
  station: FuelStation
  grades: FuelGrade[]
  onClose: () => void
}

export function FuelHistoryDialog({ station, grades, onClose }: FuelHistoryDialogProps) {
  const today = useToday()
  const history = useQuery(fuelHistoryQuery(station.id))
  const known = grades.filter((grade) =>
    pricesByDay(history.data ?? [], grade, today).some(({ price }) => price !== undefined),
  )

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle className="pr-8 break-words">{station.brand || station.name}</DialogTitle>
          <DialogDescription>
            Günstigster Preis pro Tag. Tippe auf einen Tag, um seine Stunden zu sehen.
          </DialogDescription>
        </DialogHeader>
        {!history.data ? (
          <QueryStatus queries={[history]} />
        ) : known.length === 0 ? (
          <p>Noch keine Preise gespeichert. Der Verlauf füllt sich mit der Zeit.</p>
        ) : (
          known.map((grade) => (
            <GradeHistory key={grade} grade={grade} history={history.data} today={today} />
          ))
        )}
        <p className="text-xs text-muted-foreground">
          Daten von Tankerkönig (CC BY 4.0).
        </p>
      </DialogContent>
    </Dialog>
  )
}

interface GradeHistoryProps {
  grade: FuelGrade
  /** With a price for the grade on at least one of the days. */
  history: HourPrices[]
  today: string
}

function GradeHistory({ grade, history, today }: GradeHistoryProps) {
  const [selectedDate, setSelectedDate] = useState<string>()
  const [selectedHour, setSelectedHour] = useState<string>()
  const days = pricesByDay(history, grade, today)
  const knownDays = days.filter(({ price }) => price !== undefined)
  const { date } =
    knownDays.find((day) => day.date === selectedDate) ?? knownDays[knownDays.length - 1]
  const hours = pricesByHour(history, grade, date)
  const hour = hours.find((entry) => String(entry.hour) === selectedHour && entry.price)
  const dayName = (day: string, options: Intl.DateTimeFormatOptions) =>
    day === today ? 'Heute' : formatDate(day, options)

  return (
    <section className="grid gap-3">
      <h3 className="font-bold text-primary">{fuelLabels[grade]}</h3>
      <FuelChart
        label={`${fuelLabels[grade]} pro Tag`}
        points={days.map((day) => ({
          key: day.date,
          tick: dayName(day.date, { weekday: 'short' }),
          title: dayName(day.date, { weekday: 'long', day: 'numeric', month: 'long' }),
          price: day.price,
        }))}
        selectedKey={date}
        onSelect={(key) => {
          setSelectedDate(key)
          setSelectedHour(undefined)
        }}
      />
      <FuelChart
        label={`${fuelLabels[grade]} pro Stunde, ${dayName(date, { day: 'numeric', month: 'long' })}`}
        points={hours.map((entry) => ({
          key: String(entry.hour),
          tick: entry.hour % 3 === 0 ? `${entry.hour} h` : '',
          title: `${dayName(date, { weekday: 'long' })}, ${entry.hour}–${entry.hour + 1} Uhr`,
          price: entry.price,
        }))}
        selectedKey={String((hour ?? cheapest(hours)).hour)}
        onSelect={setSelectedHour}
        selectOnHover
      />
    </section>
  )
}
