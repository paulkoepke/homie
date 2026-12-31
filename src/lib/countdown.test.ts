import { expect, it } from 'vitest'
import type { Appointment } from './agenda'
import {
  applyCountdownChange,
  type Countdown,
  formatCount,
  hasJustPassed,
  isFuture,
  linkOptions,
  splitCountdowns,
} from './countdown'

const created_at = '2027-01-01T00:00:00Z'
const countdown = (id: string, values: Partial<Countdown>): Countdown => ({
  id,
  title: '',
  date: null,
  time: null,
  counts_up: false,
  appointment_id: null,
  vacation_id: null,
  contact_id: null,
  pet_id: null,
  pinned: false,
  created_at,
  ...values,
})
const appointment = (id: string, values: Partial<Appointment>): Appointment => ({
  id,
  title: id,
  date: '2027-03-01',
  time: null,
  category: 'general',
  note: '',
  remind_before: null,
  repeat_unit: null,
  person_id: null,
  car_id: null,
  created_at,
  ...values,
})
const nothing = { appointments: [], people: [], contacts: [], pets: [] }
const titles = (entries: { title: string; date: string }[]) =>
  entries.map(({ title, date }) => `${title} ${date}`)

it('counts whole days without a time', () => {
  const now = new Date(2027, 0, 1, 23, 59)
  expect(formatCount({ date: '2027-01-01', time: null }, now)).toBe('Heute')
  expect(formatCount({ date: '2027-01-02', time: null }, now)).toBe('1 Tag')
  expect(formatCount({ date: '2027-01-24', time: null }, now)).toBe('23 Tage')
  expect(formatCount({ date: '2022-12-31', time: null }, now)).toBe('1.462 Tage')
})

it('counts to the second with a time', () => {
  const midnight = { date: '2028-01-01', time: '00:00:00' }
  expect(formatCount(midnight, new Date(2027, 11, 30, 22, 58, 57))).toBe('1 Tag 01:01:03')
  expect(formatCount(midnight, new Date(2027, 11, 31, 23, 59, 59))).toBe('00:00:01')
  expect(formatCount(midnight, new Date(2027, 11, 31, 23, 59, 59, 400))).toBe('00:00:01')
  expect(formatCount(midnight, new Date(2027, 11, 30, 23, 59, 59, 400))).toBe('1 Tag 00:00:01')
  expect(formatCount(midnight, new Date(2027, 11, 31, 0, 0, 0))).toBe('1 Tag 00:00:00')
  expect(formatCount(midnight, new Date(2027, 11, 31, 0, 0, 0, 400))).toBe('1 Tag 00:00:00')
  expect(formatCount(midnight, new Date(2028, 0, 2, 0, 0, 5, 900))).toBe('1 Tag 00:00:05')
})

it('keeps the time of day across the change to summer time', () => {
  // March 28, 2027 has 23 hours in Germany.
  expect(formatCount({ date: '2027-03-29', time: '12:00' }, new Date(2027, 2, 27, 12))).toBe(
    '2 Tage 00:00:00',
  )
})

it('moves countdowns to the past at zero, but never the ones that count up', () => {
  const countdowns = [
    countdown('a', { title: 'Tag', date: '2027-01-01' }),
    countdown('b', { title: 'Uhrzeit', date: '2027-01-01', time: '18:00:00' }),
    countdown('c', { title: 'Seit', date: '2020-05-01', counts_up: true }),
  ]
  const at = (now: Date) => {
    const { down, up, over } = splitCountdowns(countdowns, nothing, now)
    return [down, up, over].map((entries) => entries.map(({ title }) => title))
  }
  expect(at(new Date(2027, 0, 1, 17, 59, 59))).toEqual([['Tag', 'Uhrzeit'], ['Seit'], []])
  expect(at(new Date(2027, 0, 1, 18))).toEqual([['Tag'], ['Seit'], ['Uhrzeit']])
  expect(at(new Date(2027, 0, 2))).toEqual([[], ['Seit'], ['Uhrzeit', 'Tag']])
})

it('follows what it is linked to', () => {
  const countdowns = [
    countdown('a', { appointment_id: 'Konzert' }),
    countdown('b', { appointment_id: 'Training' }),
    countdown('c', { appointment_id: 'gone' }),
  ]
  const data = {
    ...nothing,
    appointments: [
      appointment('Konzert', { date: '2027-03-05' }),
      appointment('Training', { date: '2027-02-22', time: '18:00:00', repeat_unit: 'week' }),
    ],
  }
  const before = splitCountdowns(countdowns, data, new Date(2027, 2, 1, 17))
  expect(titles(before.down)).toEqual(['Training 2027-03-01', 'Konzert 2027-03-05'])
  // The next one starts right away.
  const after = splitCountdowns(countdowns, data, new Date(2027, 2, 1, 18))
  expect(titles(after.down)).toEqual(['Konzert 2027-03-05', 'Training 2027-03-08'])
  expect(after.over).toEqual([])
})

it('offers what is still to come, without the bins', () => {
  const data = {
    ...nothing,
    appointments: [
      appointment('Konzert', {}),
      appointment('Papier', { category: 'waste' }),
      appointment('Alt', { date: '2026-01-01' }),
      appointment('Verpasst', { date: '2026-02-01' }),
    ],
  }
  const now = new Date(2027, 0, 1)
  expect(linkOptions(data, now).map(({ id }) => id)).toEqual(['Konzert'])
  expect(
    linkOptions(data, now, countdown('a', { appointment_id: 'Alt' })).map(({ id }) => id),
  ).toEqual(['Alt', 'Konzert'])
})

it('only counts up from the past', () => {
  const now = new Date(2027, 0, 1, 12)
  expect(isFuture({ date: '2027-01-01', time: null }, now)).toBe(false)
  expect(isFuture({ date: '2027-01-01', time: '12:01' }, now)).toBe(true)
})

it('gives the same result when a change is applied twice', () => {
  const save = { type: 'save', countdown: countdown('a', { title: 'x' }) } as const
  const once = applyCountdownChange([], save)
  expect(applyCountdownChange(once, save)).toEqual(once)
  expect(applyCountdownChange(once, { type: 'delete', id: 'a' })).toEqual([])
})

it('celebrates only what reached zero just now', () => {
  const target = { date: '2027-01-01', time: '00:00:00' }
  expect(hasJustPassed(target, new Date(2026, 11, 31, 23, 59, 59))).toBe(false)
  expect(hasJustPassed(target, new Date(2027, 0, 1, 0, 0, 0))).toBe(true)
  expect(hasJustPassed(target, new Date(2027, 0, 1, 0, 1))).toBe(false)
  expect(hasJustPassed({ date: '2026-12-31', time: null }, new Date(2027, 0, 1))).toBe(false)
})
