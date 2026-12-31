import { expect, it } from 'vitest'
import { datePosition, onePerDay, roundTicks } from './step-chart'

it.each([
  [[800, 850], [800, 820, 840, 860]],
  [[0, 100], [0, 50, 100]],
  [[39.99, 44.99], [38, 40, 42, 44, 46]],
  [[640], [600, 650]],
  [[600], [550, 600, 650]],
  [[0.15, 0.35], [0.1, 0.2, 0.3, 0.4]],
  [[0], [0, 0.5]],
])('finds round ticks for %j', (values, ticks) => {
  expect(roundTicks(values)).toEqual(ticks)
})

it('places dates by time', () => {
  expect(datePosition('2027-01-01', '2027-01-01', '2027-01-11')).toBe(0)
  expect(datePosition('2027-01-06', '2027-01-01', '2027-01-11')).toBe(0.5)
  expect(datePosition('2027-01-01', '2027-01-01', '2027-01-01')).toBe(1)
})

it('only shows the last entry of a day', () => {
  const entries = [
    { date: '2027-01-02', id: 'c' },
    { date: '2027-01-01', id: 'b' },
    { date: '2027-01-01', id: 'a' },
  ]
  expect(onePerDay(entries).map(({ id }) => id)).toEqual(['b', 'c'])
})
