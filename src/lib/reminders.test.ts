import { expect, it } from 'vitest'
import { adjustReminder, inspectionReminder, isReminderOver, reminderOptions } from './reminders'

it('only offers whole days and the evening before without a time', () => {
  expect(reminderOptions('09:30').map(({ minutes }) => minutes)).toContain(15)
  expect(reminderOptions('').map(({ minutes }) => minutes)).toEqual([
    0, 900, 1440, 2880, 10080, 40320,
  ])
})

it('keeps a reminder that is still possible when the time changes', () => {
  expect(adjustReminder(15, '09:30')).toBe(15)
  expect(adjustReminder(15, '')).toBe(0)
  expect(adjustReminder(1440, '')).toBe(1440)
  expect(adjustReminder(900, '')).toBe(900)
  expect(adjustReminder(null, '')).toBeNull()
})

it('knows whether a reminder is over', () => {
  const now = new Date(2027, 0, 4, 12, 0)
  expect(isReminderOver('2027-01-04', '12:20', 15, now)).toBe(false)
  expect(isReminderOver('2027-01-04', '12:10', 15, now)).toBe(true)
  expect(isReminderOver('2027-01-05', '', 1440, now)).toBe(true)
  expect(isReminderOver('2027-01-05', '', 0, now)).toBe(false)
})

it('reminds of the inspection four weeks before, or later if that is over', () => {
  const now = new Date(2027, 0, 4, 12, 0)
  expect(inspectionReminder('2027-03-01', now)).toBe(40320)
  expect(inspectionReminder('2027-01-20', now)).toBe(10080)
  expect(inspectionReminder('2027-01-08', now)).toBe(1440)
})
