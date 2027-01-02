import { expect, it } from 'vitest'
import { type CheckRecord, checkReminders, type ChecksFor, groupChecks } from './health-checks'

const TODAY = '2027-01-02'

const record = (check_id: string, last_date: string | null, more = {}): CheckRecord => ({
  check_id,
  last_date,
  interval_months: null,
  hidden: false,
  ...more,
})

const group = (
  birthday: string,
  records: CheckRecord[] = [],
  checksFor: ChecksFor = 'male',
  today = TODAY,
) => groupChecks(birthday, checksFor, records, today)

const ids = (entries: { check: { id: string } }[]) => entries.map(({ check }) => check.id)
const find = (birthday: string, id: string, records: CheckRecord[], checksFor?: ChecksFor) =>
  Object.values(group(birthday, records, checksFor))
    .flat()
    .find(({ check }) => check.id === id)

it('shows what is recommended now and what comes at a higher age', () => {
  const { due, later } = group('1990-05-10')
  expect(ids(due)).toEqual(['dental', 'checkup', 'skin'])
  expect(later.map(({ check, due }) => [check.id, due])).toEqual([
    ['prostate', '2035-05-10'],
    ['colon', '2040-05-10'],
    ['aorta', '2055-05-10'],
  ])
})

it('starts on the birthday itself', () => {
  expect(ids(group('1992-01-02').due)).toContain('skin')
  expect(ids(group('1992-01-03').due)).not.toContain('skin')
})

it('only shows the checks for the chosen sex, or all', () => {
  const all = (checksFor: ChecksFor) => ids(Object.values(group('1970-01-01', [], checksFor)).flat())
  expect(all('male')).toContain('prostate')
  expect(all('male')).not.toContain('mammography')
  expect(all('female')).not.toContain('prostate')
  expect(all('all')).toEqual(expect.arrayContaining(['prostate', 'mammography']))
})

it('moves done checks down until they are due again', () => {
  const records = [record('skin', '2025-01-03')]
  expect(ids(group('1980-01-01', records).done)).toEqual(['skin'])
  expect(ids(group('1980-01-01', records, 'male', '2027-01-03').due)).toContain('skin')
})

it('uses an own interval', () => {
  const records = [record('colon', '2020-06-01', { interval_months: 120 })]
  expect(find('1970-01-01', 'colon', records)?.due).toBe('2030-06-01')
})

it('needs some checks only once', () => {
  expect(find('1955-01-01', 'aorta', [record('aorta', '2021-01-01')])?.due).toBeNull()
})

it('changes the interval with the age', () => {
  // Once before 35, then every three years.
  expect(find('1995-06-01', 'checkup', [record('checkup', '2020-01-01')])?.due).toBe('2030-06-01')
  expect(find('1985-06-01', 'checkup', [record('checkup', '2026-01-01')])?.due).toBe('2029-01-01')
  const smear = (last: string) => find('1991-08-01', 'cervix', [record('cervix', last)], 'female')
  expect(smear('2026-07-01')?.due).toBe('2027-07-01')
  expect(smear('2026-09-01')?.due).toBe('2029-09-01')
})

it('waits for the birthday after an early check', () => {
  expect(find('1983-01-01', 'prostate', [record('prostate', '2024-01-01')])?.due).toBe('2028-01-01')
})

it('ends at the highest age', () => {
  expect(find('1940-01-01', 'mammography', [], 'female')).toBeUndefined()
  const done = [record('mammography', '2026-06-01')]
  expect(find('1951-02-01', 'mammography', done, 'female')?.due).toBeNull()
})

it('keeps hidden checks apart and without reminders', () => {
  const records = [record('prostate', null, { hidden: true }), record('skin', '2026-01-01')]
  const groups = group('1990-05-10', records)
  expect(ids(groups.hidden)).toEqual(['prostate'])
  expect(checkReminders(groups, TODAY)).toEqual(['2028-01-01', '2040-05-10', '2055-05-10'])
})
