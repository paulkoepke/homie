import { expect, it } from 'vitest'
import {
  type AgendaEntry,
  type Appointment,
  applyAppointmentChange,
  findNext,
  groupByMonth,
  homeAgenda,
  nextOccurrences,
  rescheduleChange,
  splitAppointments,
} from './agenda'

const appointment = (id: string, date: string, time: string | null = null): Appointment => ({
  id,
  title: id,
  date,
  time,
  note: '',
  category: 'general',
  remind_before: null,
  repeat_unit: null,
  person_id: null,
  car_id: null,
  created_at: '2027-01-01T00:00:00Z',
})
const ids = (appointments: Appointment[]) => appointments.map(({ id }) => id)

it('sorts by day and time and keeps today among the upcoming ones', () => {
  const { upcoming, past } = splitAppointments(
    [
      appointment('later', '2027-02-01'),
      appointment('evening', '2027-01-04', '20:15:00'),
      appointment('older', '2026-12-01'),
      // Not sent yet, so without seconds.
      appointment('morning', '2027-01-04', '08:00'),
      appointment('yesterday', '2027-01-03'),
      appointment('all-day', '2027-01-04'),
    ],
    '2027-01-04',
  )
  expect(ids(upcoming)).toEqual(['all-day', 'morning', 'evening', 'later'])
  expect(ids(past)).toEqual(['yesterday', 'older'])
  expect(groupByMonth(upcoming).map(([month, items]) => [month, items.length])).toEqual([
    ['2027-01', 3],
    ['2027-02', 1],
  ])
})

it('adds, replaces and deletes, also when applied twice', () => {
  const start = [appointment('a', '2027-01-04')]
  for (const [appointments, expected] of [
    [{ type: 'save', appointment: appointment('b', '2027-01-05') }, ['a', 'b']],
    [{ type: 'save', appointment: appointment('a', '2027-01-06') }, ['a']],
    [{ type: 'delete', id: 'a' }, []],
  ] as const) {
    const once = applyAppointmentChange(start, appointments)
    expect(ids(once)).toEqual(expected)
    expect(applyAppointmentChange(once, appointments)).toEqual(once)
  }
})

it('finds the next appointment of a category', () => {
  const vet = (id: string, date: string) => ({ ...appointment(id, date), category: 'vet' as const })
  const appointments = [
    vet('later', '2027-03-01'),
    vet('past', '2027-01-01'),
    vet('next', '2027-02-01'),
    appointment('general', '2027-01-05'),
  ]
  expect(findNext(appointments, 'vet', '2027-01-04')?.id).toBe('next')
  expect(findNext(appointments, 'inspection', '2027-01-04')).toBeUndefined()
})

it('finds the next inspection of each car', () => {
  const inspection = (id: string, date: string, car_id: string | null) => ({
    ...appointment(id, date),
    category: 'inspection' as const,
    car_id,
  })
  const appointments = [
    inspection('unknown', '2027-01-05', null),
    inspection('golf', '2027-02-01', 'golf'),
    inspection('fiat', '2027-03-01', 'fiat'),
  ]
  expect(findNext(appointments, 'inspection', '2027-01-04', 'fiat')?.id).toBe('fiat')
  expect(findNext(appointments, 'inspection', '2027-01-04', 'golf')?.id).toBe('golf')
  expect(findNext(appointments, 'inspection', '2027-01-04', 'new')).toBeUndefined()
})

it.each([
  ['week', '2026-12-28', '2027-01-04', '2027-01-04'],
  ['week', '2026-12-29', '2027-01-04', '2027-01-05'],
  ['month', '2026-12-31', '2027-02-01', '2027-02-28'],
  ['month', '2026-12-31', '2027-03-01', '2027-03-31'],
  ['year', '2024-02-29', '2027-01-04', '2027-02-28'],
  ['year', '2027-06-01', '2027-01-04', '2027-06-01'],
  [null, '2026-12-01', '2027-01-04', '2026-12-01'],
] as const)('repeats every %s from %s, seen from %s', (repeat_unit, date, from, next) => {
  expect(nextOccurrences([{ ...appointment('a', date), repeat_unit }], from)).toMatchObject([
    { id: 'a', date: next },
  ])
})

it('finds the next date of a repeating appointment', () => {
  const weekly = { ...appointment('a', '2026-12-01'), repeat_unit: 'week' as const }
  expect(findNext([weekly], 'general', '2027-01-04')?.date).toBe('2027-01-05')
})

it('treats appointments as over once their time is reached', () => {
  const now = new Date('2027-01-04T18:30')
  const weekly = { ...appointment('weekly', '2026-12-28', '18:00:00'), repeat_unit: 'week' as const }
  const { upcoming, past } = splitAppointments(
    nextOccurrences(
      [
        appointment('reached', '2027-01-04', '18:30:00'),
        appointment('all-day', '2027-01-04'),
        appointment('later', '2027-01-04', '18:31:00'),
        weekly,
      ],
      '2027-01-04',
      now,
    ),
    '2027-01-04',
    now,
  )
  expect(ids(upcoming)).toEqual(['all-day', 'later', 'weekly'])
  expect(upcoming.at(-1)?.date).toBe('2027-01-11')
  expect(ids(past)).toEqual(['reached'])
})

it('hints at bins the day before and lists everything that is next on the start page', () => {
  const entry = (id: string, date: string, category: AgendaEntry['category']): AgendaEntry => ({
    ...appointment(id, date),
    category,
  })
  const { waste, next } = homeAgenda(
    [
      entry('bin yesterday', '2027-01-03', 'waste'),
      entry('bin today', '2027-01-04', 'waste'),
      entry('bin tomorrow', '2027-01-05', 'waste'),
      entry('bin later', '2027-01-06', 'waste'),
      entry('birthday soon', '2027-01-18', 'birthday'),
      entry('birthday later', '2027-01-19', 'birthday'),
      entry('travel', '2027-07-01', 'travel'),
    ],
    '2027-01-04',
    new Date('2027-01-04T12:00'),
  )
  expect(waste.map(({ id }) => id)).toEqual(['bin tomorrow'])
  expect(next.map(({ id }) => id)).toEqual([
    'bin today',
    'bin tomorrow',
    'bin later',
    'birthday soon',
    'birthday later',
    'travel',
  ])
})

it('creates, moves or removes an appointment by its date', () => {
  const current = appointment('a', '2027-01-04', '10:00')
  const created = appointment('new', '')
  expect(rescheduleChange(undefined, '', created)).toBeUndefined()
  expect(rescheduleChange(current, '2027-01-04', created)).toBeUndefined()
  expect(rescheduleChange(undefined, '2027-01-05', created)).toMatchObject({
    appointment: { id: 'new', date: '2027-01-05' },
  })
  expect(rescheduleChange(current, '2027-01-05', created)).toMatchObject({
    appointment: { id: 'a', date: '2027-01-05', time: '10:00' },
  })
  expect(rescheduleChange(current, '', created)).toEqual({ type: 'delete', id: 'a' })
})
